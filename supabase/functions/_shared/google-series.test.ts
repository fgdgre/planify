import { assertEquals, assertRejects } from 'jsr:@std/assert@1'
import { SERIES_FETCH_LIMIT, rememberNewSeries } from './google-series.ts'

type Reply = { status: number; body?: unknown } | 'offline'

function fakeStore(knownIds: string[], failWith?: { lookup?: string; save?: string }) {
  const saved: any[] = []
  const lookups: string[][] = []

  const store = {
    from(table: string) {
      const query: any = {
        select: () => query,
        eq: () => query,
        in: (_column: string, ids: string[]) => {
          lookups.push(ids)
          if (failWith?.lookup) return Promise.resolve({ data: null, error: { message: failWith.lookup } })
          return Promise.resolve({
            data: ids.filter((id) => knownIds.includes(id)).map((id) => ({ recurring_event_id: id })),
            error: null,
          })
        },
        upsert: (rows: unknown[], options: unknown) => {
          if (failWith?.save) return Promise.resolve({ error: { message: failWith.save } })
          saved.push({ table, rows, options })
          return Promise.resolve({ error: null })
        },
      }
      return query
    },
  }

  return { store, saved, lookups }
}

async function withGoogle<T>(replies: Record<string, Reply>, run: (requested: string[]) => Promise<T>) {
  const original = globalThis.fetch
  const requested: string[] = []

  globalThis.fetch = ((input: string | URL | Request) => {
    const url = new URL(String(input))
    const seriesId = decodeURIComponent(url.pathname.split('/').pop() ?? '')
    requested.push(seriesId)

    const reply = replies[seriesId] ?? { status: 200, body: {} }
    if (reply === 'offline') return Promise.reject(new TypeError('network down'))
    return Promise.resolve(new Response(JSON.stringify(reply.body ?? {}), { status: reply.status }))
  }) as typeof fetch

  try {
    return await run(requested)
  } finally {
    globalThis.fetch = original
  }
}

Deno.test('rememberNewSeries asks Google only about series it has not stored', async () => {
  const { store, saved } = fakeStore(['known'])

  await withGoogle({ fresh: { status: 200, body: { recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=MO'] } } }, async (requested) => {
    await rememberNewSeries(store, 'token', 'acc', 'primary', ['known', 'fresh'])
    assertEquals(requested, ['fresh'])
  })

  assertEquals(saved.length, 1)
  assertEquals(saved[0].table, 'calendar_event_series')
  assertEquals(saved[0].rows, [
    { google_account_id: 'acc', calendar_id: 'primary', recurring_event_id: 'fresh', recurrence_rule: 'RRULE:FREQ=WEEKLY;BYDAY=MO' },
  ])
  assertEquals(saved[0].options, { onConflict: 'google_account_id,calendar_id,recurring_event_id', ignoreDuplicates: true })
})

Deno.test('rememberNewSeries stores a series Google no longer returns, and retries a failed one later', async () => {
  const { store, saved } = fakeStore([])

  await withGoogle({ gone: { status: 404 }, flaky: { status: 500 }, down: 'offline', plain: { status: 200, body: {} } }, async () => {
    await rememberNewSeries(store, 'token', 'acc', 'primary', ['gone', 'flaky', 'down', 'plain'])
  })

  assertEquals(
    saved[0].rows.map((row: any) => [row.recurring_event_id, row.recurrence_rule]),
    [['gone', null], ['plain', null]],
  )
})

Deno.test('rememberNewSeries does nothing when every series is known or there are none', async () => {
  const { store, saved, lookups } = fakeStore(['a', 'b'])

  await withGoogle({}, async (requested) => {
    await rememberNewSeries(store, 'token', 'acc', 'primary', ['a', 'b'])
    await rememberNewSeries(store, 'token', 'acc', 'primary', [])
    assertEquals(requested, [])
  })

  assertEquals(saved, [])
  assertEquals(lookups.length, 1)
})

Deno.test('rememberNewSeries limits how many series it fetches in one sync', async () => {
  const { store, saved } = fakeStore([])
  const ids = Array.from({ length: SERIES_FETCH_LIMIT + 5 }, (_, index) => `s${index}`)

  await withGoogle({}, async (requested) => {
    await rememberNewSeries(store, 'token', 'acc', 'primary', ids)
    assertEquals(requested.length, SERIES_FETCH_LIMIT)
  })

  assertEquals(saved[0].rows.length, SERIES_FETCH_LIMIT)
})

Deno.test('rememberNewSeries reports a database error', async () => {
  await assertRejects(() => rememberNewSeries(fakeStore([], { lookup: 'boom' }).store, 'token', 'acc', 'primary', ['a']), Error, 'boom')

  await withGoogle({}, async () => {
    await assertRejects(() => rememberNewSeries(fakeStore([], { save: 'nope' }).store, 'token', 'acc', 'primary', ['a']), Error, 'nope')
  })
})
