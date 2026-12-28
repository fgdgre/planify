import { beforeEach, describe, expect, it, vi } from 'vitest'

const demo = vi.hoisted(() => ({ on: false }))
vi.mock('@shared/api/demo', () => ({ isDemoMode: () => demo.on }))

import { browserLabel, currentPushAddress, dropPushSubscription, isPushSupported, keepPushOnlyFor, subscribeToPush } from '@shared/lib/push'

const OWNER = 'planify:push-owner'
const unsubscribe = vi.fn(async () => true)
const subscription = { endpoint: 'https://fcm.googleapis.com/a', unsubscribe, toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/a', keys: {} }) }
const pushManager = { getSubscription: vi.fn(), subscribe: vi.fn() }
const serviceWorker = { register: vi.fn(), getRegistration: vi.fn(), ready: Promise.resolve({ pushManager }) }

describe('the push address of this browser', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    demo.on = false
    localStorage.clear()
    pushManager.getSubscription.mockResolvedValue(subscription)
    pushManager.subscribe.mockResolvedValue(subscription)
    serviceWorker.getRegistration.mockResolvedValue({ pushManager })
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: serviceWorker })
    vi.stubGlobal('PushManager', class {})
    vi.stubGlobal('Notification', { permission: 'granted' })
  })

  it('is never touched in the demo', async () => {
    demo.on = true

    expect(isPushSupported()).toBe(false)
    expect(await currentPushAddress()).toBeNull()
    await dropPushSubscription()
    expect(serviceWorker.getRegistration).not.toHaveBeenCalled()
  })

  it('starts fresh, so an address made with an old key cannot stay', async () => {
    const saved = await subscribeToPush('key', 'user-1')

    expect(serviceWorker.register).toHaveBeenCalledWith('/push-worker.js')
    expect(unsubscribe.mock.invocationCallOrder[0]).toBeLessThan(pushManager.subscribe.mock.invocationCallOrder[0]!)
    expect(pushManager.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: 'key' })
    expect(saved).toEqual({ endpoint: 'https://fcm.googleapis.com/a', keys: {} })
    expect(localStorage.getItem(OWNER)).toBe('user-1')
  })

  it('is dropped on sign-out', async () => {
    localStorage.setItem(OWNER, 'user-1')
    await dropPushSubscription()

    expect(unsubscribe).toHaveBeenCalled()
    expect(localStorage.getItem(OWNER)).toBeNull()
  })

  it('is dropped when another person signs in, and kept for the same one', async () => {
    localStorage.setItem(OWNER, 'user-1')
    await keepPushOnlyFor('user-1')
    expect(unsubscribe).not.toHaveBeenCalled()

    await keepPushOnlyFor('user-2')
    expect(unsubscribe).toHaveBeenCalled()
  })

  it('costs nothing for people who never turned it on', async () => {
    await keepPushOnlyFor('user-1')
    await dropPushSubscription()

    expect(serviceWorker.getRegistration).not.toHaveBeenCalled()
  })

  it('has a name people recognise', () => {
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko)'
    const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'

    expect(browserLabel(`${mac} Chrome/140.0.0.0 Safari/537.36`)).toBe('Chrome on Mac')
    expect(browserLabel(`${windows} AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36 Edg/140.0`)).toBe('Edge on Windows')
    expect(browserLabel(`${windows} Gecko/20100101 Firefox/140.0`)).toBe('Firefox on Windows')
    expect(browserLabel('Mozilla/5.0 (Linux; Android 10; K) Chrome/140.0.0.0 Mobile Safari/537.36')).toBe('Chrome on Android')
    expect(browserLabel('something else')).toBe('Browser')
  })
})
