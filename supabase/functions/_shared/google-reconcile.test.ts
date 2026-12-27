import { assertEquals } from 'jsr:@std/assert@1'
import { checkMissingEvents, pairMovedOccurrences } from './google-reconcile.ts'

const stored = (id: string, start: string, series: string | null = 'daily') => ({
  id: `row-${id}`,
  external_event_id: id,
  start_at: start,
  recurring_event_id: series,
})

const fresh = (id: string, start: string, series = 'daily') => ({ id, recurringEventId: series, start: { dateTime: start } })

const now = Date.parse('2026-12-27T08:00:00Z')

Deno.test('dates of a moved series keep their rows', () => {
  const pairs = pairMovedOccurrences(
    [stored('daily_1', '2026-12-28T09:00:00Z'), stored('daily_2', '2026-12-29T09:00:00Z')],
    [fresh('daily_b', '2026-12-29T11:00:00Z'), fresh('daily_a', '2026-12-28T11:00:00Z')],
    now,
  )

  assertEquals(pairs, [
    { rowId: 'row-daily_1', from: 'daily_1', to: 'daily_a' },
    { rowId: 'row-daily_2', from: 'daily_2', to: 'daily_b' },
  ])
})

Deno.test('"this and following" continues the same series under a new id', () => {
  const pairs = pairMovedOccurrences(
    [stored('weekly_1', '2026-12-28T09:00:00Z', 'weekly')],
    [fresh('new', '2026-12-30T09:00:00Z', 'weekly_R20261228T090000')],
    now,
  )

  assertEquals(pairs.length, 1)
})

Deno.test('unrelated, far or past dates are not paired', () => {
  assertEquals(pairMovedOccurrences([stored('a', '2026-12-28T09:00:00Z', 'one')], [fresh('b', '2026-12-28T11:00:00Z', 'two')], now), [])
  assertEquals(pairMovedOccurrences([stored('a', '2026-12-28T09:00:00Z')], [fresh('b', '2027-03-27T09:00:00Z')], now), [])
  assertEquals(pairMovedOccurrences([stored('a', '2026-11-27T09:00:00Z')], [fresh('b', '2026-11-27T11:00:00Z')], now), [])
  assertEquals(pairMovedOccurrences([stored('a', '2026-12-28T09:00:00Z', null)], [fresh('b', '2026-12-28T11:00:00Z')], now), [])
})

Deno.test('one new date takes only one row', () => {
  const pairs = pairMovedOccurrences(
    [stored('a', '2026-12-28T09:00:00Z'), stored('b', '2026-12-29T09:00:00Z')],
    [fresh('c', '2026-12-29T10:00:00Z')],
    now,
  )

  assertEquals(pairs, [{ rowId: 'row-b', from: 'b', to: 'c' }])
})

const answering = (replies: Record<string, { status: number; body?: unknown } | 'offline'>) => (id: string) => {
  const reply = replies[id]!
  if (reply === 'offline') return Promise.reject(new TypeError('network down'))
  return Promise.resolve(new Response(JSON.stringify(reply.body ?? {}), { status: reply.status }))
}

Deno.test('only events that Google calls gone or cancelled are cancelled', async () => {
  const alive = { id: 'moved', status: 'confirmed', start: { dateTime: '2027-06-01T09:00:00Z' } }
  const result = await checkMissingEvents(
    ['deleted', 'gone', 'cancelled', 'moved', 'forbidden', 'broken', 'offline'],
    answering({
      deleted: { status: 404 },
      gone: { status: 410 },
      cancelled: { status: 200, body: { id: 'cancelled', status: 'cancelled' } },
      moved: { status: 200, body: alive },
      forbidden: { status: 403 },
      broken: { status: 500 },
      offline: 'offline',
    }),
  )

  assertEquals(result, { cancelled: ['deleted', 'gone', 'cancelled'], alive: [alive] })
})

Deno.test('a long list is checked in parts and the rest waits for the next sync', async () => {
  let running = 0
  let most = 0
  const ids = Array.from({ length: 400 }, (_, index) => `e${index}`)
  const result = await checkMissingEvents(ids, async () => {
    running += 1
    most = Math.max(most, running)
    await Promise.resolve()
    running -= 1
    return new Response('{}', { status: 404 })
  })

  assertEquals(most <= 10, true)
  assertEquals(result.cancelled.length, 300)
})
