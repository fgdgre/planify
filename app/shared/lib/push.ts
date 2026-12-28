import { isDemoMode } from '@shared/api/demo'

const WORKER = '/push-worker.js'
const OWNER_KEY = 'planify:push-owner'

const BROWSERS: [RegExp, string][] = [
  [/Edg\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/Firefox\//, 'Firefox'],
  [/Chrome\//, 'Chrome'],
  [/Safari\//, 'Safari'],
]
const SYSTEMS: [RegExp, string][] = [
  [/Android/, 'Android'],
  [/iPhone|iPad/, 'iPhone'],
  [/Windows/, 'Windows'],
  [/CrOS/, 'ChromeOS'],
  [/Macintosh/, 'Mac'],
  [/Linux/, 'Linux'],
]

const nameIn = (names: [RegExp, string][], userAgent: string) => names.find(([pattern]) => pattern.test(userAgent))?.[1]

export const browserLabel = (userAgent = navigator.userAgent) => {
  const browser = nameIn(BROWSERS, userAgent) ?? 'Browser'
  const system = nameIn(SYSTEMS, userAgent)

  return system ? `${browser} on ${system}` : browser
}

export const isPushSupported = () =>
  !isDemoMode() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const currentSubscription = async () => {
  if (!isPushSupported()) return null

  const registration = await navigator.serviceWorker.getRegistration('/')
  return (await registration?.pushManager.getSubscription()) ?? null
}

export const currentPushAddress = async () => (await currentSubscription())?.endpoint ?? null

export const subscribeToPush = async (publicKey: string, userId: string) => {
  await navigator.serviceWorker.register(WORKER)
  const { pushManager } = await navigator.serviceWorker.ready

  await (await pushManager.getSubscription())?.unsubscribe()
  const subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })
  localStorage.setItem(OWNER_KEY, userId)

  return subscription.toJSON()
}

export const dropPushSubscription = async () => {
  if (isDemoMode() || !localStorage.getItem(OWNER_KEY)) return

  localStorage.removeItem(OWNER_KEY)
  await (await currentSubscription())?.unsubscribe()
}

export const keepPushOnlyFor = async (userId: string) => {
  if (isDemoMode()) return

  const owner = localStorage.getItem(OWNER_KEY)
  if (owner && owner !== userId) await dropPushSubscription()
}
