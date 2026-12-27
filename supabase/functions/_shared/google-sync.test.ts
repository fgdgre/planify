import { assertEquals, assertRejects } from 'jsr:@std/assert@1'
import { syncAccountEvents } from './google-sync.ts'

const DAY = 24 * 60 * 60 * 1000
const inDays = (days: number) => new Date(Date.now() + days * DAY).toISOString()
const inOneHour = () => new Date(Date.now() + 60 * 60 * 1000).toISOString()

const googleEvent = (id: string, days: number, over: Record<string, unknown> = {}) => ({
  id,
  status: 'confirmed',
  summary: id,
  start: { dateTime: inDays(days) },
  end: { dateTime: inDays(days + 0.04) },
  ...over,
})

const row = (id: string, days: number, series: string | null = null) => ({
  id: `row-${id}`,
  external_event_id: id,
  status: 'confirmed',
  start_at: inDays(days),
  recurring_event_id: series,
})

type World = {
  stored: ReturnType<typeof row>[]
  listed: unknown[]
  single?: Record<string, { status: number; body?: unknown }>
  expiresAt?: string
  refresh?: { status: number; body: unknown }
  hasKeys?: boolean
}

async function sync({ stored, listed, single = {}, expiresAt = inOneHour(), refresh, hasKeys = true }: World) {
  const env = { SUPABASE_URL: 'http://db.test', SUPABASE_SERVICE_ROLE_KEY: 'k', GOOGLE_CLIENT_ID: 'i', GOOGLE_CLIENT_SECRET: 's' }
  for (const [name, value] of Object.entries(env)) Deno.env.set(name, value)
  if (!hasKeys) Deno.env.set('GOOGLE_CLIENT_ID', '')

  const writes: { table: string; method: string; body: any; query: string }[] = []
  const asked: string[] = []
  const original = globalThis.fetch
  const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init)
    const url = new URL(request.url)

    if (url.host === 'oauth2.googleapis.com') return json(refresh!.body, refresh!.status)

    if (url.host === 'www.googleapis.com') {
      const id = url.pathname.split('/events/')[1]
      if (!id) return json({ items: listed })
      asked.push(decodeURIComponent(id))
      const answer = single[decodeURIComponent(id)] ?? { status: 404 }
      return json(answer.body ?? {}, answer.status)
    }

    const table = url.pathname.split('/').pop()!
    if (request.method !== 'GET') {
      writes.push({ table, method: request.method, body: await request.json(), query: decodeURIComponent(url.search) })
      return new Response(null, { status: 204 })
    }

    const account = { id: 'acc', user_id: 'u1', access_token: 't', refresh_token: 'r', expires_at: expiresAt, scopes: [] }
    const tables: Record<string, unknown> = { google_calendars: [{ calendar_id: 'main' }], google_accounts: [account], calendar_events: stored }
    return json(tables[table] ?? [])
  }) as typeof fetch

  let failure: unknown = null
  try {
    await syncAccountEvents('acc', 'u1')
  } catch (error) {
    failure = error
  } finally {
    globalThis.fetch = original
  }

  const events = writes.filter((write) => write.table === 'calendar_events')
  return {
    asked,
    failure,
    writes,
    saved: events.filter((write) => write.method === 'POST').flatMap((write) => write.body.map((item: any) => item.external_event_id)),
    cancelled: events.filter((write) => write.body.status === 'cancelled').map((write) => write.query),
    renamed: events.filter((write) => write.body.external_event_id).map((write) => [write.query, write.body.external_event_id]),
  }
}

const quiet = { sanitizeOps: false, sanitizeResources: false }

Deno.test('an old all-day event that Google stops listing is not cancelled', quiet, async () => {
  const result = await sync({
    stored: [row('holiday', -30)],
    listed: [],
    single: { holiday: { status: 200, body: { id: 'holiday', status: 'confirmed', start: { date: '2026-11-25' }, end: { date: '2026-11-26' } } } },
  })

  assertEquals(result.failure, null)
  assertEquals(result.asked, ['holiday'])
  assertEquals(result.cancelled, [])
})

Deno.test('a meeting moved beyond the window gets its new date', quiet, async () => {
  const result = await sync({ stored: [row('far', 5)], listed: [], single: { far: { status: 200, body: googleEvent('far', 200) } } })

  assertEquals(result.saved, ['far'])
  assertEquals(result.cancelled, [])
})

Deno.test('a deleted meeting is cancelled, and Google is asked only about missing ones', quiet, async () => {
  const result = await sync({ stored: [row('kept', 1), row('deleted', 2)], listed: [googleEvent('kept', 1)] })

  assertEquals(result.asked, ['deleted'])
  assertEquals(result.cancelled, ['?id=in.(row-deleted)'])
})

Deno.test('a moved series keeps its rows, so nothing is cancelled', quiet, async () => {
  const result = await sync({
    stored: [row('s_1', 1, 's'), row('s_2', 2, 's')],
    listed: [googleEvent('s_a', 1.1, { recurringEventId: 's' }), googleEvent('s_b', 2.1, { recurringEventId: 's' })],
  })

  assertEquals(result.renamed.map(([, id]) => id), ['s_a', 's_b'])
  assertEquals(result.asked, ['s'])
  assertEquals(result.cancelled, [])
  assertEquals(result.saved, ['s_a', 's_b'])
})

Deno.test('a refused key marks the account, any other failure does not', quiet, async () => {
  const refused = await sync({ stored: [], listed: [], expiresAt: inDays(-1), refresh: { status: 400, body: { error: 'invalid_grant' } } })
  const [mark] = refused.writes

  await assertRejects(() => Promise.reject(refused.failure), Error, 'refused the refresh token')
  assertEquals([mark?.table, Object.keys(mark?.body)], ['google_accounts', ['reconnect_needed_at']])
  assertEquals(mark?.query.includes('reconnect_needed_at=is.null'), true)

  const broken = await sync({ stored: [], listed: [], expiresAt: inDays(-1), refresh: { status: 500, body: { error: 'server_error' } } })
  assertEquals(broken.writes, [])
})

Deno.test('a new key clears the mark', quiet, async () => {
  const result = await sync({ stored: [], listed: [], expiresAt: inDays(-1), refresh: { status: 200, body: { access_token: 'n', expires_in: 3600 } } })

  assertEquals(result.writes[0]?.body.reconnect_needed_at, null)
})

Deno.test('without keys for Google nothing is asked and no account is marked', quiet, async () => {
  const result = await sync({ stored: [], listed: [], expiresAt: inDays(-1), hasKeys: false })

  await assertRejects(() => Promise.reject(result.failure), Error, 'google_not_set_up')
  assertEquals(result.writes, [])
})

Deno.test('guests are stored after their events, and a hidden guest list changes nothing', quiet, async () => {
  const guest = { email: 'priya@partner.example', displayName: 'Priya', responseStatus: 'accepted' }
  const result = await sync({
    stored: [],
    listed: [googleEvent('open', 1, { attendees: [guest] }), googleEvent('alone', 2), googleEvent('hidden', 3, { attendeesOmitted: true })],
  })

  const names = result.writes.map((write) => write.table)
  const [guests] = result.writes.filter((write) => write.table === 'replace_event_guests')

  assertEquals(names.indexOf('calendar_events') < names.indexOf('replace_event_guests'), true)
  assertEquals(guests!.body, {
    account: 'acc',
    events: [
      { calendar_id: 'main', external_event_id: 'open', guests: [{ email: 'priya@partner.example', name: 'Priya', response: 'accepted' }] },
      { calendar_id: 'main', external_event_id: 'alone', guests: [] },
    ],
  })
})
