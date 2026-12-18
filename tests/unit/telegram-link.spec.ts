import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { FunctionsHttpError } from '@supabase/supabase-js'

const invoke = vi.fn()
vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ functions: { invoke } }) }))

const { useTelegramLink } = await import('@features/integrations/telegram/composables/telegram-link')

const NOW = new Date('2026-12-18T10:00:00.000Z')
const NOT_LINKED = { linked: false, username: null, leadMinutes: 15 }
const LINKED = { linked: true, username: 'ivan', leadMinutes: 15 }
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

  it('explains that the demo cannot connect', async () => {
    invoke.mockResolvedValue(failure(400, 'demo_unavailable'))
    const telegram = start()

    await telegram.connect()

    expect(telegram.connectUrl.value).toBeNull()
    expect(telegram.error.value).toBe('Telegram cannot be connected in the demo.')
    expect(telegram.isBusy.value).toBe(false)
  })

  it('saves a new reminder time', async () => {
    invoke.mockResolvedValue(answer({ ...LINKED, leadMinutes: 30 }))
    const telegram = start()

    await telegram.setLeadMinutes(30)

    expect(invoke).toHaveBeenCalledWith('telegram-link', { method: 'POST', body: { action: 'set_lead', leadMinutes: 30 } })
    expect(telegram.status.value?.leadMinutes).toBe(30)
  })

  it('does not send a reminder time outside the choices', async () => {
    const telegram = start()

    await telegram.setLeadMinutes(7)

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
