import { describe, expect, it, vi } from 'vitest'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { createFakeClient } from '@shared/api/demo/fake-client'
import { createSeed, DEMO_USER, DEMO_USER_ID } from '@shared/api/demo/seed'
import { GOOGLE_ACCOUNT_SELECT } from '@shared/constants/google-accounts'

const NOT_AVAILABLE = 'Not available in the demo'

describe('fake auth', () => {
  const db = createFakeClient(createSeed(new Date('2026-10-22T10:00:00Z')))

  it('exposes a fixed demo user', () => {
    expect(DEMO_USER.id).toBe(DEMO_USER_ID)
    expect(DEMO_USER.email).toBe('demo@planify.app')
  })

  it('getSession and getUser return the demo user', async () => {
    const session = await db.auth.getSession()
    expect(session.error).toBeNull()
    expect(session.data.session?.user).toEqual(DEMO_USER)

    const user = await db.auth.getUser()
    expect(user.data.user).toEqual(DEMO_USER)
    expect(user.error).toBeNull()
  })

  it('onAuthStateChange returns a subscription and never emits', () => {
    const callback = vi.fn()
    const { data } = db.auth.onAuthStateChange(callback)

    expect(() => data.subscription.unsubscribe()).not.toThrow()
    expect(callback).not.toHaveBeenCalled()
  })

  it.each([
    ['signOut', () => db.auth.signOut()],
    ['updateUser', () => db.auth.updateUser({ password: 'x' })],
    ['signInWithPassword', () => db.auth.signInWithPassword({ email: 'a@b.c', password: 'x' })],
    ['signUp', () => db.auth.signUp({ email: 'a@b.c', password: 'x' })],
    ['signInWithOAuth', () => db.auth.signInWithOAuth({ provider: 'google' })],
    ['resetPasswordForEmail', () => db.auth.resetPasswordForEmail('a@b.c')],
  ])('%s resolves with a "not available" error', async (_name, call) => {
    const result = await call()
    expect(result.error?.message).toBe(NOT_AVAILABLE)
  })
})

describe('fake functions.invoke', () => {
  const db = createFakeClient(createSeed(new Date('2026-10-22T10:00:00Z')))

  it.each(['google-list-calendars', 'google-sync-events'])('%s succeeds without doing anything', async (name) => {
    const result = await db.functions.invoke(name, { body: { googleAccountId: 'x' } })
    expect(result).toMatchObject({ data: { ok: true }, error: null })
  })

  it.each(['google-oauth-start', 'google-oauth-complete'])('%s fails with demo_unavailable like a server error', async (name) => {
    const { data, error } = await db.functions.invoke(name, { method: 'GET' })

    expect(data).toBeNull()
    expect(error).toBeInstanceOf(FunctionsHttpError)
    const response = (error as FunctionsHttpError).context as Response
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'demo_unavailable' })
  })

  it('telegram-link reports a workspace that is not connected', async () => {
    const result = await db.functions.invoke('telegram-link', { method: 'GET' })
    expect(result).toEqual({ data: { linked: false, username: null, leadMinutes: [15], messageDetails: ['account_name', 'account_email', 'location', 'meeting', 'notes'], notificationTypes: ['event_created', 'event_invited', 'event_moved', 'event_cancelled', 'event_conflict', 'account_reconnect'] }, error: null })
  })

  it('telegram-link refuses to connect in the demo', async () => {
    const { data, error } = await db.functions.invoke('telegram-link', { method: 'POST', body: { action: 'connect' } })

    expect(data).toBeNull()
    expect(await ((error as FunctionsHttpError).context as Response).json()).toEqual({ error: 'demo_unavailable' })
  })

  it('ignores a query string on the function name', async () => {
    const { error } = await db.functions.invoke('google-oauth-start?app_origin=https%3A%2F%2Fx.test', { method: 'GET' })
    expect(error).toBeInstanceOf(FunctionsHttpError)
  })
})

describe('seed', () => {
  const now = new Date('2026-10-22T10:00:00') // a Thursday, local time
  const seed = createSeed(now)

  it('has three Google accounts on the expected domains', () => {
    expect(seed.google_accounts.map((a) => a.email.split('@')[1])).toEqual(['acme.com', 'studio.io', 'gmail.com'])
    expect(seed.google_accounts.every((a) => a.user_id === DEMO_USER_ID)).toBe(true)
  })

  it('puts about fifteen events inside Monday to Friday of the current week and two on the next Monday, 9:00-17:00', () => {
    expect(seed.calendar_events.length).toBeGreaterThanOrEqual(14)
    expect(seed.calendar_events.length).toBeLessThanOrEqual(18)
    expect(seed.calendar_events.filter((event) => new Date(event.start_at).getDate() === 26)).toHaveLength(2)

    for (const event of seed.calendar_events) {
      const start = new Date(event.start_at)
      const end = new Date(event.end_at)
      expect(start.getFullYear()).toBe(2026)
      expect(start.getMonth()).toBe(9)
      expect([19, 20, 21, 22, 23, 26]).toContain(start.getDate()) // Mon 19th - Fri 23rd, Mon 26th
      expect(start.getHours()).toBeGreaterThanOrEqual(9)
      expect(end.getHours() + end.getMinutes() / 60).toBeLessThanOrEqual(17)
      expect(end.getTime()).toBeGreaterThan(start.getTime())
    }
  })

  it('mixes Google and internal events and contains an overlap', () => {
    const accountIds = new Set(seed.google_accounts.map((a) => a.id))
    const internal = seed.calendar_events.filter((e) => e.is_internal)
    const google = seed.calendar_events.filter((e) => !e.is_internal)

    expect(internal.length).toBeGreaterThan(0)
    expect(google.every((e) => e.google_account_id && accountIds.has(e.google_account_id))).toBe(true)
    expect(new Set(google.map((e) => e.google_account_id)).size).toBe(3)
    expect(internal.every((e) => e.google_account_id === null)).toBe(true)

    const sorted = [...seed.calendar_events].sort((a, b) => a.start_at.localeCompare(b.start_at))
    const overlaps = sorted.filter((e, i) => i > 0 && e.start_at < sorted[i - 1]!.end_at && e.start_at.slice(0, 10) === sorted[i - 1]!.start_at.slice(0, 10))
    expect(overlaps.length).toBeGreaterThanOrEqual(1)
  })

  it('has about six notes, some linked to seeded events and some free', () => {
    const eventIds = new Set(seed.calendar_events.map((e) => e.id))
    const noteIds = new Set(seed.notes.map((n) => n.id))
    const linkedNoteIds = new Set(seed.note_events.map((link) => link.note_id))
    expect(seed.notes).toHaveLength(7)
    expect(seed.note_events.every((link) => eventIds.has(link.calendar_event_id) && noteIds.has(link.note_id))).toBe(true)
    expect(seed.notes.some((n) => linkedNoteIds.has(n.id))).toBe(true)
    expect(seed.notes.some((n) => !linkedNoteIds.has(n.id))).toBe(true)
    expect(seed.notes.some((n) => seed.note_events.filter((link) => link.note_id === n.id).length > 1)).toBe(true)
    expect(seed.notes.every((n) => n.content_text)).toBe(true)
  })

  it('has a settings row with a colour for every account and for internal events', () => {
    const [settings] = seed.settings
    const colors = (settings!.preferences as { eventsColors: Record<string, { lightColors: { main: string } }> }).eventsColors

    expect(Object.keys(colors).sort()).toEqual(['internal', ...seed.google_accounts.map((a) => a.id)].sort())
    expect(settings!.user_id).toBe(DEMO_USER_ID)
  })

  it('serves the public google account columns through the fake client', async () => {
    const db = createFakeClient(seed)
    const { data } = await db.from('google_accounts').select(GOOGLE_ACCOUNT_SELECT).order('created_at', { ascending: false })

    expect(data).toHaveLength(3)
    expect(data![0]).not.toHaveProperty('access_token')
    expect(data![0]).not.toHaveProperty('refresh_token')
  })

  it.each([
    ['a Monday', '2026-10-19', 19],
    ['a Tuesday', '2026-10-20', 20],
    ['a Friday', '2026-10-23', 23],
    ['a Sunday', '2026-10-25', 25],
  ])('puts the full day with the overlap on %s when that is today', (_, day, date) => {
    const { calendar_events: events } = createSeed(new Date(`${day}T20:00:00`))
    const today = events.filter((event) => new Date(event.start_at).getDate() === date).map(({ title }) => title)

    expect(today).toEqual(expect.arrayContaining(['Acme standup', 'Client call', 'Design sync', 'Dentist']))
    expect(Math.min(...events.map((event) => new Date(event.start_at).getDate()))).toBe(19)
    expect(Math.max(...events.map((event) => new Date(event.start_at).getDate()))).toBe(26)
  })

  it('creates a repeating event and deletes it from one date on', async () => {
    const db = createFakeClient(createSeed(new Date(2026, 11, 22, 10)))
    const dates = [1, 8, 15].map((day) => ({ start_at: new Date(2027, 0, day, 9).toISOString(), end_at: new Date(2027, 0, day, 10).toISOString() }))
    const { data: ids } = await db.rpc('create_event_series', { new_event: { title: 'Gym', recurrence_rule: 'RRULE:FREQ=WEEKLY' }, dates })
    const gym = async () => (await db.from('calendar_events').select('*').eq('title', 'Gym').order('start_at')).data!

    expect((await gym()).map((event) => event.id)).toEqual(ids)
    expect(new Set((await gym()).map((event) => event.recurring_event_id)).size).toBe(1)
    expect((await gym())[0]).toMatchObject({ is_internal: true, recurrence_rule: 'RRULE:FREQ=WEEKLY' })

    expect((await db.rpc('delete_event_series', { target_event_id: ids![1]! })).data).toBe(2)
    expect((await gym()).map((event) => event.id)).toEqual([ids![0]])
    expect((await db.rpc('delete_event_series', { target_event_id: 'unknown' })).data).toBe(0)
  })

  it('remembers that both events of a pair are kept, for every date of a series', async () => {
    const db = createFakeClient(createSeed(new Date(2026, 11, 22, 10)))
    const events = (await db.from('calendar_events').select('*').order('start_at')).data!
    const [standup, later] = events.filter(({ title }) => title === 'Acme standup')
    const call = events.find(({ title }) => title === 'Client call')!
    const kept = async () => (await db.from('event_conflicts').select('*')).data!.map(({ first_key: first, second_key: second, kept_at: at }) => [first, second, Boolean(at)])

    expect((await db.rpc('keep_both_events', { first_event_id: standup!.id, second_event_id: call.id })).data).toBe(true)
    expect(await kept()).toEqual([[call.id, 'acme-standup', true]])
    expect((await db.rpc('keep_both_events', { first_event_id: later!.id, second_event_id: call.id, keep: false })).data).toBe(true)
    expect(await kept()).toEqual([[call.id, 'acme-standup', false]])
    expect((await db.rpc('keep_both_events', { first_event_id: standup!.id, second_event_id: later!.id })).data).toBe(false)
    expect((await db.rpc('keep_both_events', { first_event_id: standup!.id, second_event_id: 'unknown' })).data).toBe(false)
  })

  it('keeps templates', async () => {
    const db = createFakeClient(createSeed(new Date()))
    const { data } = await db.from('event_templates').insert({ name: 'Call', title: 'Client call' }).select().single()

    expect(data).toMatchObject({ name: 'Call', duration_minutes: 60, all_day: false, note_id: null })
  })
})
