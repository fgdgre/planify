import { getCurrentScope, onScopeDispose, ref } from 'vue'
import { EdgeFunctionError, callEdgeFunction } from '@shared/api/edge-functions'
import { API } from '@shared/constants/api'
import {
  TELEGRAM_ERROR_MESSAGES,
  TELEGRAM_FALLBACK_ERROR,
  TELEGRAM_LEAD_MINUTES,
  TELEGRAM_STATUS_CHECK_MS,
  type TelegramLeadMinutes,
} from '../constants'
import type { TelegramConnectLink, TelegramLinkStatus } from '../types'

const isLeadMinutes = (value: number): value is TelegramLeadMinutes =>
  (TELEGRAM_LEAD_MINUTES as readonly number[]).includes(value)

const toMessage = (failure: unknown) =>
  (failure instanceof EdgeFunctionError && TELEGRAM_ERROR_MESSAGES[failure.code]) || TELEGRAM_FALLBACK_ERROR

export const useTelegramLink = () => {
  const status = ref<TelegramLinkStatus | null>(null)
  const connectUrl = ref<string | null>(null)
  const isLoading = ref(false)
  const isBusy = ref(false)
  const error = ref<string | null>(null)

  let timer: ReturnType<typeof setInterval> | null = null
  let linkExpiresAt = 0

  const stopChecking = () => {
    if (timer) clearInterval(timer)
    timer = null
  }

  const forgetLink = () => {
    stopChecking()
    connectUrl.value = null
  }

  const readStatus = () => callEdgeFunction<TelegramLinkStatus>(API.FUNCTIONS.TELEGRAM_LINK, { method: 'GET' })

  const post = <T>(body: Record<string, unknown>) => callEdgeFunction<T>(API.FUNCTIONS.TELEGRAM_LINK, { body })

  const checkWhetherLinked = async () => {
    if (Date.now() >= linkExpiresAt) {
      forgetLink()
      return
    }

    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return

    try {
      const next = await readStatus()
      if (!timer) return

      status.value = next
      if (next.linked) forgetLink()
    } catch {
      return
    }
  }

  const run = async (busy: typeof isLoading, action: () => Promise<void>) => {
    busy.value = true
    error.value = null

    try {
      await action()
    } catch (failure) {
      error.value = toMessage(failure)
    } finally {
      busy.value = false
    }
  }

  const load = () =>
    run(isLoading, async () => {
      status.value = await readStatus()
    })

  const connect = () =>
    run(isBusy, async () => {
      forgetLink()

      const link = await post<TelegramConnectLink>({ action: 'connect' })

      connectUrl.value = link.url
      linkExpiresAt = Date.parse(link.expiresAt)
      timer = setInterval(checkWhetherLinked, TELEGRAM_STATUS_CHECK_MS)
    })

  const setLeadMinutes = async (leadMinutes: number) => {
    if (!isLeadMinutes(leadMinutes)) return

    await run(isBusy, async () => {
      status.value = await post<TelegramLinkStatus>({ action: 'set_lead', leadMinutes })
    })
  }

  const disconnect = () =>
    run(isBusy, async () => {
      forgetLink()
      status.value = await post<TelegramLinkStatus>({ action: 'disconnect' })
    })

  if (getCurrentScope()) onScopeDispose(stopChecking)

  return { status, connectUrl, isLoading, isBusy, error, load, connect, setLeadMinutes, disconnect }
}
