import { computed, getCurrentScope, onScopeDispose, ref } from 'vue'
import { EdgeFunctionError, callEdgeFunction } from '@shared/api/edge-functions'
import { API } from '@shared/constants/api'
import {
  TELEGRAM_ERROR_MESSAGES,
  TELEGRAM_FALLBACK_ERROR,
  TELEGRAM_LEAD_MINUTES,
  TELEGRAM_MAX_REMINDERS,
  TELEGRAM_MESSAGE_DETAILS,
  TELEGRAM_NOTIFICATION_TYPES,
  TELEGRAM_STATUS_CHECK_MS,
  telegramLeadLabel,
} from '../constants'
import type { TelegramChoiceOption, TelegramConnectLink, TelegramLeadOption, TelegramLinkStatus } from '../types'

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

  const leadOptions = computed<TelegramLeadOption[]>(() => {
    const picked = status.value?.leadMinutes ?? []
    const locked = !status.value || isBusy.value

    return TELEGRAM_LEAD_MINUTES.map((minutes) => {
      const checked = picked.includes(minutes)
      const isLastOne = checked && picked.length === 1
      const isOverLimit = !checked && picked.length >= TELEGRAM_MAX_REMINDERS

      return { minutes, label: telegramLeadLabel(minutes), checked, disabled: locked || isLastOne || isOverLimit }
    })
  })

  const toggleLead = async (minutes: number) => {
    const option = leadOptions.value.find((candidate) => candidate.minutes === minutes)
    if (!status.value || !option || option.disabled) return

    const picked = status.value.leadMinutes
    const leadMinutes = (option.checked ? picked.filter((lead) => lead !== minutes) : [...picked, minutes]).sort(
      (left, right) => right - left,
    )

    await run(isBusy, async () => {
      status.value = await post<TelegramLinkStatus>({ action: 'set_leads', leadMinutes })
    })
  }

  const choicesOf = (offered: readonly { value: string; label: string }[], picked: string[]): TelegramChoiceOption[] => {
    const disabled = !status.value || isBusy.value

    return offered.map((choice) => ({ ...choice, checked: picked.includes(choice.value), disabled }))
  }

  const toggleChoice = async (options: TelegramChoiceOption[], value: string, save: (picked: string[]) => Record<string, unknown>) => {
    const option = options.find((candidate) => candidate.value === value)
    if (!option || option.disabled) return

    const picked = options
      .filter((candidate) => (candidate.value === value ? !candidate.checked : candidate.checked))
      .map((candidate) => candidate.value)

    await run(isBusy, async () => {
      status.value = await post<TelegramLinkStatus>(save(picked))
    })
  }

  const detailOptions = computed(() => choicesOf(TELEGRAM_MESSAGE_DETAILS, status.value?.messageDetails ?? []))

  const notificationOptions = computed(() => choicesOf(TELEGRAM_NOTIFICATION_TYPES, status.value?.notificationTypes ?? []))

  const toggleDetail = (value: string) =>
    toggleChoice(detailOptions.value, value, (messageDetails) => ({ action: 'set_details', messageDetails }))

  const setNotifications = async (values: string[], isOn: boolean) => {
    const options = notificationOptions.value
    if (!options.some(({ value, disabled, checked }) => values.includes(value) && !disabled && checked !== isOn)) return

    const notificationTypes = options.filter(({ value, checked }) => (values.includes(value) ? isOn : checked)).map(({ value }) => value)

    await run(isBusy, async () => {
      status.value = await post<TelegramLinkStatus>({ action: 'set_notifications', notificationTypes })
    })
  }

  const disconnect = () =>
    run(isBusy, async () => {
      forgetLink()
      status.value = await post<TelegramLinkStatus>({ action: 'disconnect' })
    })

  if (getCurrentScope()) onScopeDispose(stopChecking)

  return {
    status,
    connectUrl,
    leadOptions,
    detailOptions,
    notificationOptions,
    isLoading,
    isBusy,
    error,
    load,
    connect,
    toggleLead,
    toggleDetail,
    setNotifications,
    disconnect,
  }
}
