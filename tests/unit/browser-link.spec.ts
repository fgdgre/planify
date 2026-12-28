import { beforeEach, describe, expect, it, vi } from 'vitest'

const call = vi.hoisted(() => vi.fn())
const push = vi.hoisted(() => ({
  isPushSupported: vi.fn(),
  currentPushAddress: vi.fn(),
  subscribeToPush: vi.fn(),
  dropPushSubscription: vi.fn(),
  browserLabel: () => 'Chrome on Mac',
}))
const demo = vi.hoisted(() => ({ on: false }))
vi.mock('@shared/api/edge-functions', () => ({
  callEdgeFunction: call,
  EdgeFunctionError: class extends Error { constructor(public status: number, public code: string) { super(code) } },
}))
vi.mock('@shared/lib/push', () => push)
vi.mock('@shared/api/demo', () => ({ isDemoMode: () => demo.on }))

import { EdgeFunctionError } from '@shared/api/edge-functions'
import { useBrowserLink } from '@features/integrations/browser/composables/browser-link'

const TYPES = ['event_created', 'event_invited']
const OFF = { publicKey: 'key', browsers: [], notificationTypes: TYPES }
const ON = { ...OFF, browsers: [{ id: 'a', label: 'Chrome on Mac', isThis: true }, { id: 'b', label: 'Edge on Windows', isThis: false }] }
const requestPermission = vi.fn()

const loaded = async (status: unknown = OFF) => {
  call.mockResolvedValueOnce(status)
  const link = useBrowserLink()
  await link.load()
  call.mockClear()
  return link
}

describe('useBrowserLink', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    demo.on = false
    push.isPushSupported.mockReturnValue(true)
    push.currentPushAddress.mockResolvedValue('https://fcm.googleapis.com/a')
    push.subscribeToPush.mockResolvedValue({ endpoint: 'https://fcm.googleapis.com/a', keys: {} })
    requestPermission.mockResolvedValue('granted')
    vi.stubGlobal('Notification', { permission: 'default', requestPermission })
  })

  it('loads the status without asking for the permission', async () => {
    call.mockResolvedValue(ON)
    const link = useBrowserLink()
    await link.load()

    expect(call).toHaveBeenCalledWith('browser-link', { body: { action: 'status', endpoint: 'https://fcm.googleapis.com/a' } })
    expect(requestPermission).not.toHaveBeenCalled()
    expect(link.state.value).toBe('on')
    expect(link.otherBrowsers.value).toEqual([{ id: 'b', label: 'Edge on Windows', isThis: false }])
  })

  it('asks for the permission on a click and connects', async () => {
    const link = await loaded()
    call.mockResolvedValue(ON)
    const done = link.turnOn('user-1')
    expect(link.state.value).toBe('waiting')
    await done

    expect(requestPermission).toHaveBeenCalledTimes(1)
    expect(push.subscribeToPush).toHaveBeenCalledWith('key', 'user-1')
    expect(call).toHaveBeenCalledWith('browser-link', {
      body: { action: 'connect', subscription: { endpoint: 'https://fcm.googleapis.com/a', keys: {} }, label: 'Chrome on Mac' },
    })
    expect(link.state.value).toBe('on')
  })

  it('explains what to do when the browser blocks it, and connects once it is allowed', async () => {
    const link = await loaded()
    requestPermission.mockResolvedValue('denied')
    await link.turnOn('user-1')
    expect(link.state.value).toBe('blocked')
    expect(call).not.toHaveBeenCalled()

    requestPermission.mockResolvedValue('granted')
    call.mockResolvedValue(ON)
    await link.turnOn('user-1')
    expect(link.state.value).toBe('on')
  })

  it('stays off when the person closes the question', async () => {
    const link = await loaded()
    requestPermission.mockResolvedValue('default')
    await link.turnOn('user-1')

    expect(link.state.value).toBe('off')
    expect(link.error.value).toBeNull()
  })

  it('gives the address back when it could not be saved', async () => {
    const link = await loaded()
    call.mockRejectedValue(new EdgeFunctionError(409, 'too_many_browsers'))
    await link.turnOn('user-1')

    expect(push.dropPushSubscription).toHaveBeenCalled()
    expect(link.state.value).toBe('off')
    expect(link.error.value).toContain('ten browsers')
  })

  it('turns this browser off on the server and in the browser', async () => {
    const link = await loaded(ON)
    call.mockResolvedValue(OFF)
    await link.turnOff()

    expect(call).toHaveBeenCalledWith('browser-link', { body: { action: 'disconnect', endpoint: 'https://fcm.googleapis.com/a' } })
    expect(push.dropPushSubscription).toHaveBeenCalled()
    expect(link.state.value).toBe('off')
  })

  it('removes another browser and keeps this one', async () => {
    const link = await loaded(ON)
    call.mockResolvedValue({ ...ON, browsers: [ON.browsers[0]] })
    await link.remove('b')

    expect(call).toHaveBeenCalledWith('browser-link', { body: { action: 'disconnect', browserId: 'b', endpoint: 'https://fcm.googleapis.com/a' } })
    expect(push.dropPushSubscription).not.toHaveBeenCalled()
  })

  it('sends a test and says so until something else happens', async () => {
    const link = await loaded(ON)
    call.mockResolvedValue(ON)
    await link.sendTest()
    expect(link.isTestSent.value).toBe(true)

    await link.setNotifications(['event_created'], false)
    expect(call).toHaveBeenLastCalledWith('browser-link', { body: { action: 'set_notifications', notificationTypes: ['event_invited'], endpoint: 'https://fcm.googleapis.com/a' } })
    expect(link.isTestSent.value).toBe(false)
  })

  it('shows this browser as off when the push service no longer knows it', async () => {
    const link = await loaded(ON)
    call.mockRejectedValueOnce(new EdgeFunctionError(404, 'browser_not_connected')).mockResolvedValueOnce(OFF)
    await link.sendTest()

    expect(link.state.value).toBe('off')
    expect(link.error.value).toContain('Turn it on again')
  })

  it('says when the browser cannot do it, and never asks in the demo', async () => {
    push.isPushSupported.mockReturnValue(false)
    expect((await loaded()).state.value).toBe('unsupported')

    demo.on = true
    const link = await loaded()
    expect(link.state.value).toBe('off')
    await link.turnOn('user-1')
    expect(requestPermission).not.toHaveBeenCalled()
    expect(link.error.value).toBe('Browser notifications are not available in the demo.')
  })
})
