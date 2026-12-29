import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { NOTIFICATION_PREFERENCE_KEYS } from '@entities/notification/constants/types'

const invoke = vi.fn()
vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ functions: { invoke } }) }))

const { useTelegramLink } = await import('@features/integrations/telegram/composables/telegram-link')

const NOW = new Date('2026-12-18T10:00:00.000Z')
const DETAILS = ['account_name', 'account_email', 'location', 'meeting', 'notes']
const TYPES = ['event_created', 'event_invited', 'event_cancelled']
const NOT_LINKED = { linked: false, username: null, leadMinutes: [15], messageDetails: DETAILS, notificationTypes: TYPES }
const LINKED = { linked: true, username: 'ivan', leadMinutes: [15], messageDetails: DETAILS, notificationTypes: TYPES }
const TWO_REMINDERS = { ...LINKED, leadMinutes: [60, 10] }
const THREE_REMINDERS = { ...LINKED, leadMinutes: [60, 30, 5] }
const CONNECT = { url: 'https://t.me/PlanifyBot?start=token', expiresAt: '2026-12-18T10:15:00.000Z' }

const answer = (data: unknown) => ({ data, error: null })
const failure = (status: number, code: string) => ({
  data: null,
  error: new FunctionsHttpError(new Response(JSON.stringify({ error: code }), { status })),
})

const statusCalls = () => invoke.mock.calls.filter(([, options]) => options.method === 'GET').length

let scope: ReturnType<typeof effectScope>
const start = () => scope.run(() => useTelegramLink())!

describe('useTelegramLink', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    invoke.mockReset()
    scope = effectScope()
  })

  afterEach(() => {
    scope.stop()
    vi.useRealTimers()
  })

  it('loads the link status', async () => {
    invoke.mockResolvedValue(answer(LINKED))
    const telegram = start()

    await telegram.load()

    expect(invoke).toHaveBeenCalledWith('telegram-link', { method: 'GET', body: undefined })
    expect(telegram.status.value).toEqual(LINKED)
    expect(telegram.error.value).toBeNull()
    expect(telegram.isLoading.value).toBe(false)
  })

  it('reports a failed load and keeps the status empty', async () => {
    invoke.mockResolvedValue(failure(500, 'db_error'))
    const telegram = start()

    await telegram.load()

    expect(telegram.status.value).toBeNull()
    expect(telegram.error.value).toBe('Something went wrong. Try again in a minute.')
  })

  it('offers the bot link and checks until the chat is connected', async () => {
    invoke
      .mockResolvedValueOnce(answer(CONNECT))
      .mockResolvedValueOnce(answer(NOT_LINKED))
      .mockResolvedValueOnce(answer(LINKED))
    const telegram = start()

    await telegram.connect()

    expect(invoke).toHaveBeenCalledWith('telegram-link', { method: 'POST', body: { action: 'connect' } })
    expect(telegram.connectUrl.value).toBe(CONNECT.url)

    await vi.advanceTimersByTimeAsync(5000)
    expect(telegram.connectUrl.value).toBe(CONNECT.url)

    await vi.advanceTimersByTimeAsync(5000)
    expect(telegram.status.value).toEqual(LINKED)
    expect(telegram.connectUrl.value).toBeNull()

    await vi.advanceTimersByTimeAsync(30000)
    expect(statusCalls()).toBe(2)
  })

  it('stops offering the link once it has expired', async () => {
    invoke.mockResolvedValueOnce(answer({ ...CONNECT, expiresAt: '2026-12-18T10:00:12.000Z' })).mockResolvedValue(answer(NOT_LINKED))
    const telegram = start()

    await telegram.connect()
    await vi.advanceTimersByTimeAsync(15000)

    expect(telegram.connectUrl.value).toBeNull()
    const callsAtExpiry = statusCalls()

    await vi.advanceTimersByTimeAsync(30000)
    expect(statusCalls()).toBe(callsAtExpiry)
  })

  it('stops checking when the page that uses it goes away', async () => {
    invoke.mockResolvedValueOnce(answer(CONNECT)).mockResolvedValue(answer(NOT_LINKED))
    const telegram = start()

    await telegram.connect()
    scope.stop()
    await vi.advanceTimersByTimeAsync(30000)

    expect(statusCalls()).toBe(0)
    expect(telegram.connectUrl.value).toBe(CONNECT.url)
  })

  it('explains that the demo has no Telegram', async () => {
    invoke.mockResolvedValue(failure(400, 'demo_unavailable'))
    const telegram = start()

    await telegram.connect()

    expect(telegram.connectUrl.value).toBeNull()
    expect(telegram.error.value).toBe('Telegram is not available in the demo.')
    expect(telegram.isBusy.value).toBe(false)
  })

  const loaded = async (status: unknown) => {
    invoke.mockResolvedValueOnce(answer(status))
    const telegram = start()
    await telegram.load()
    invoke.mockClear()
    return telegram
  }

  const optionsOf = (telegram: ReturnType<typeof start>) =>
    telegram.leadOptions.value.map((option) => `${option.label}${option.checked ? ' on' : ''}${option.disabled ? ' locked' : ''}`)

  it('marks the reminder times in use', async () => {
    const telegram = await loaded(TWO_REMINDERS)

    expect(optionsOf(telegram)).toEqual(['1 min', '5 min', '10 min on', '15 min', '30 min', '1 hour on'])
  })

  it('locks the last reminder so there is always one', async () => {
    const telegram = await loaded(LINKED)

    expect(optionsOf(telegram)).toEqual(['1 min', '5 min', '10 min', '15 min on locked', '30 min', '1 hour'])
  })

  it('locks the free choices once three reminders are picked', async () => {
    const telegram = await loaded(THREE_REMINDERS)

    expect(optionsOf(telegram)).toEqual(['1 min locked', '5 min on', '10 min locked', '15 min locked', '30 min on', '1 hour on'])
  })

  it('locks every choice until the status has loaded', () => {
    expect(optionsOf(start())).toEqual(['1 min locked', '5 min locked', '10 min locked', '15 min locked', '30 min locked', '1 hour locked'])
  })

  it('adds a reminder and keeps the list ordered from the farthest', async () => {
    const telegram = await loaded(TWO_REMINDERS)
    invoke.mockResolvedValue(answer({ ...LINKED, leadMinutes: [60, 30, 10] }))

    await telegram.toggleLead(30)

    expect(invoke).toHaveBeenCalledWith('telegram-link', { method: 'POST', body: { action: 'set_leads', leadMinutes: [60, 30, 10] } })
    expect(telegram.status.value?.leadMinutes).toEqual([60, 30, 10])
  })

  it('removes a reminder', async () => {
    const telegram = await loaded(TWO_REMINDERS)
    invoke.mockResolvedValue(answer({ ...LINKED, leadMinutes: [60] }))

    await telegram.toggleLead(10)

    expect(invoke).toHaveBeenCalledWith('telegram-link', { method: 'POST', body: { action: 'set_leads', leadMinutes: [60] } })
  })

  it('does not remove the last reminder, add a fourth, or accept a time that is not offered', async () => {
    const one = await loaded(LINKED)
    await one.toggleLead(15)

    const three = await loaded(THREE_REMINDERS)
    await three.toggleLead(10)
    await three.toggleLead(7)

    expect(invoke).not.toHaveBeenCalled()
  })

  it('changes nothing before the status has loaded', async () => {
    await start().toggleLead(30)

    expect(invoke).not.toHaveBeenCalled()
  })

  const detailsOf = (telegram: ReturnType<typeof start>) =>
    telegram.detailOptions.value.map((option) => `${option.label}${option.checked ? ' on' : ''}${option.disabled ? ' locked' : ''}`)

  it('marks the details shown in messages', async () => {
    const telegram = await loaded(LINKED)

    expect(detailsOf(telegram)).toEqual(['Account name on', 'Account email on', 'Location on', 'Meeting link on', 'Organizer', 'Notes on'])
  })

  it('locks the details until the status has loaded', () => {
    expect(detailsOf(start())).toEqual([
      'Account name locked',
      'Account email locked',
      'Location locked',
      'Meeting link locked',
      'Organizer locked',
      'Notes locked',
    ])
  })

  it('adds a detail in the order it is offered', async () => {
    const telegram = await loaded(LINKED)
    const all = ['account_name', 'account_email', 'location', 'meeting', 'organizer', 'notes']
    invoke.mockResolvedValue(answer({ ...LINKED, messageDetails: all }))

    await telegram.toggleDetail('organizer')

    expect(invoke).toHaveBeenCalledWith('telegram-link', { method: 'POST', body: { action: 'set_details', messageDetails: all } })
    expect(telegram.status.value?.messageDetails).toEqual(all)
  })

  it('lets the last detail go', async () => {
    const telegram = await loaded({ ...LINKED, messageDetails: ['notes'] })
    invoke.mockResolvedValue(answer({ ...LINKED, messageDetails: [] }))

    await telegram.toggleDetail('notes')

    expect(invoke).toHaveBeenCalledWith('telegram-link', { method: 'POST', body: { action: 'set_details', messageDetails: [] } })
  })

  it('changes no detail before the status has loaded or when it is not offered', async () => {
    await start().toggleDetail('notes')
    const telegram = await loaded(LINKED)
    await telegram.toggleDetail('password')

    expect(invoke).not.toHaveBeenCalled()
  })

  const notificationsOf = (telegram: ReturnType<typeof start>) =>
    telegram.notificationOptions.value.map((option) => `${option.label}${option.checked ? ' on' : ''}${option.disabled ? ' locked' : ''}`)

  it('marks the notifications sent to Telegram', async () => {
    const telegram = await loaded(LINKED)

    expect(notificationsOf(telegram)).toEqual([
      'New events on',
      'Invitations on',
      'Moved events',
      'Cancelled events on',
      'Deleted events',
      'Events at the same time',
      'Account connected',
      'Account disconnected',
      'Broken connections',
      'Settings changed',
    ])
  })

  it('offers every type the app can notify about', () => {
    expect(start().notificationOptions.value.map((option) => option.value)).toEqual([...NOTIFICATION_PREFERENCE_KEYS])
  })

  it('locks the notifications until the status has loaded', () => {
    expect(start().notificationOptions.value.every((option) => option.disabled && !option.checked)).toBe(true)
  })

  it('turns a notification on in the order it is offered', async () => {
    const telegram = await loaded({ ...LINKED, notificationTypes: ['event_cancelled'] })
    const both = ['event_invited', 'event_cancelled']
    invoke.mockResolvedValue(answer({ ...LINKED, notificationTypes: both }))

    await telegram.setNotifications(['event_invited'], true)

    expect(invoke).toHaveBeenCalledWith('telegram-link', { method: 'POST', body: { action: 'set_notifications', notificationTypes: both } })
    expect(telegram.status.value?.notificationTypes).toEqual(both)
  })

  it('lets the last notification go', async () => {
    const telegram = await loaded({ ...LINKED, notificationTypes: ['event_created'] })
    invoke.mockResolvedValue(answer({ ...LINKED, notificationTypes: [] }))

    await telegram.setNotifications(['event_created'], false)

    expect(invoke).toHaveBeenCalledWith('telegram-link', { method: 'POST', body: { action: 'set_notifications', notificationTypes: [] } })
  })

  it('changes no notification before the status has loaded or when it is not offered', async () => {
    await start().setNotifications(['event_created'], true)
    const telegram = await loaded(LINKED)
    await telegram.setNotifications(['event_reminder'], true)

    expect(invoke).not.toHaveBeenCalled()
  })

  it('disconnects and forgets a pending link', async () => {
    invoke.mockResolvedValueOnce(answer(CONNECT)).mockResolvedValueOnce(answer(NOT_LINKED))
    const telegram = start()

    await telegram.connect()
    await telegram.disconnect()

    expect(invoke).toHaveBeenLastCalledWith('telegram-link', { method: 'POST', body: { action: 'disconnect' } })
    expect(telegram.status.value).toEqual(NOT_LINKED)
    expect(telegram.connectUrl.value).toBeNull()

    await vi.advanceTimersByTimeAsync(30000)
    expect(statusCalls()).toBe(0)
  })
})
