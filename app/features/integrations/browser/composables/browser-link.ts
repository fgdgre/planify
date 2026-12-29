import { computed, ref } from 'vue'
import { isDemoMode } from '@shared/api/demo'
import { EdgeFunctionError, callEdgeFunction } from '@shared/api/edge-functions'
import { API } from '@shared/constants/api'
import { browserLabel, currentPushAddress, dropPushSubscription, isPushSupported, subscribeToPush } from '@shared/lib/push'
import type { BrowserLinkState, BrowserLinkStatus } from '../types'

const TYPES = [
  'event_created',
  'event_invited',
  'event_moved',
  'event_cancelled',
  'event_deleted',
  'event_conflict',
  'account_connected',
  'account_disconnected',
  'account_reconnect',
  'preferences_updated',
]

const NOT_IN_DEMO = 'Browser notifications are not available in the demo.'
const FALLBACK_ERROR = 'Something went wrong. Try again in a minute.'
const ERRORS: Record<string, string> = {
  demo_unavailable: NOT_IN_DEMO,
  too_many_browsers: 'You have connected ten browsers. Remove one of them first.',
  browser_not_connected: 'This browser is no longer connected. Turn it on again.',
  push_unavailable: 'The notification service is not answering right now. Try again in a minute.',
}

export const useBrowserLink = () => {
  const status = ref<BrowserLinkStatus | null>(null)
  const isLoading = ref(false)
  const isBusy = ref(false)
  const isBlocked = ref(false)
  const isWaiting = ref(false)
  const isTestSent = ref(false)
  const error = ref<string | null>(null)

  const state = computed<BrowserLinkState>(() => {
    if (!isPushSupported() && !isDemoMode()) return 'unsupported'
    if (!status.value) return isLoading.value ? 'loading' : 'failed'
    if (isWaiting.value) return 'waiting'
    if (isBlocked.value) return 'blocked'
    return status.value.browsers.some(({ isThis }) => isThis) ? 'on' : 'off'
  })

  const otherBrowsers = computed(() => status.value?.browsers.filter(({ isThis }) => !isThis) ?? [])

  const options = computed(() => {
    const picked = status.value?.notificationTypes ?? []
    const disabled = !status.value || isBusy.value

    return TYPES.map((value) => ({ value, checked: picked.includes(value), disabled }))
  })

  const post = (body: Record<string, unknown>) => callEdgeFunction<BrowserLinkStatus>(API.FUNCTIONS.BROWSER_LINK, { body })

  const readStatus = async () => {
    status.value = await post({ action: 'status', endpoint: await currentPushAddress() })
  }

  const run = async (busy: typeof isLoading, action: () => Promise<void>) => {
    busy.value = true
    error.value = null
    isTestSent.value = false

    try {
      await action()
    } catch (failure) {
      const code = failure instanceof EdgeFunctionError ? failure.code : ''
      if (code === 'browser_not_connected') await readStatus().catch(() => undefined)
      error.value = ERRORS[code] ?? FALLBACK_ERROR
    } finally {
      busy.value = false
    }
  }

  const load = () =>
    run(isLoading, async () => {
      isBlocked.value = isPushSupported() && Notification.permission === 'denied'
      await readStatus()
    })

  const turnOn = async (userId: string) => {
    const publicKey = status.value?.publicKey
    if (!publicKey || isBusy.value) return

    if (isDemoMode()) {
      error.value = NOT_IN_DEMO
      return
    }

    isWaiting.value = true
    await run(isBusy, async () => {
      const permission = await Notification.requestPermission()
      isBlocked.value = permission === 'denied'
      if (permission !== 'granted') return

      try {
        status.value = await post({ action: 'connect', subscription: await subscribeToPush(publicKey, userId), label: browserLabel() })
      } catch (failure) {
        await dropPushSubscription()
        throw failure
      }
    })
    isWaiting.value = false
  }

  const turnOff = () =>
    run(isBusy, async () => {
      status.value = await post({ action: 'disconnect', endpoint: await currentPushAddress() })
      await dropPushSubscription()
    })

  const remove = (browserId: string) =>
    run(isBusy, async () => {
      status.value = await post({ action: 'disconnect', browserId, endpoint: await currentPushAddress() })
    })

  const sendTest = () =>
    run(isBusy, async () => {
      status.value = await post({ action: 'test', endpoint: await currentPushAddress() })
      isTestSent.value = true
    })

  const setNotifications = async (values: string[], isOn: boolean) => {
    const current = options.value
    if (!current.some(({ value, disabled, checked }) => values.includes(value) && !disabled && checked !== isOn)) return

    const notificationTypes = current.filter(({ value, checked }) => (values.includes(value) ? isOn : checked)).map(({ value }) => value)

    await run(isBusy, async () => {
      status.value = await post({ action: 'set_notifications', notificationTypes, endpoint: await currentPushAddress() })
    })
  }

  return { state, otherBrowsers, options, isBusy, isTestSent, error, load, turnOn, turnOff, remove, sendTest, setNotifications }
}
