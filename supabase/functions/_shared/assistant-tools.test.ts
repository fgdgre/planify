import { assertEquals, assertRejects } from 'jsr:@std/assert@1'
import {
  AssistantInputError,
  type AssistantStore,
  type StoredEvent,
  type StoredNote,
  getEvent,
  getNote,
  listEvents,
  searchEvents,
  searchNotes,
  upcomingEvents,
} from './assistant-tools.ts'

const NOW = new Date('2026-12-22T12:30:00.000Z')

const event = (over: Partial<StoredEvent> = {}): StoredEvent => ({
  id: 'event-1',
  title: 'Front Retro',
  start_at: '2026-12-22T13:00:00+00:00',
  end_at: '2026-12-22T14:00:00+00:00',
  all_day: false,
  status: 'confirmed',
  response_status: null,
  location: 'Room 10',
  meeting_url: 'https://meet.test/x',
  description: null,
  organizer: 'Lead',
  account: { id: 'acc-1', email: 'me@work.test', display_name: 'Google Name' },
  notes: [{ id: 'note-1', title: 'Retro notes' }],
  ...over,
})

type Calls = { events: { from: string; to: string }[]; searches: { term: string; limit: number }[]; eventSearches: { term: string; today: string; limit: number; includeCancelled: boolean }[] }

const storeWith = ({
  events = [],
  past = [],
  notes = [],
  preferences = { timeZone: 'Europe/Warsaw' },
}: { events?: StoredEvent[]; past?: StoredEvent[]; notes?: StoredNote[]; preferences?: Record<string, unknown> } = {}): AssistantStore & { calls: Calls } => {
  const calls: Calls = { events: [], searches: [], eventSearches: [] }

  return {
    calls,
    preferences: () => Promise.resolve(preferences),
    eventsBetween: (from, to) => {
      calls.events.push({ from: from.toISOString(), to: to.toISOString() })
      return Promise.resolve(events)
    },
    searchNotes: (term, limit) => {
      calls.searches.push({ term, limit })
      return Promise.resolve(notes)
    },
    searchEvents: (term, options) => {
      calls.eventSearches.push({ term, ...options, today: options.today.toISOString() })
      return Promise.resolve({ fromToday: events, beforeToday: past })
    },
    findNote: (id) => Promise.resolve(notes.find((note) => note.id === id) ?? null),
    findEvent: (id) => Promise.resolve(events.find((item) => item.id === id) ?? null),
    change: () => Promise.reject(new Error('not expected')),
    restore: () => Promise.reject(new Error('not expected')),
  }
}

const note = (over: Partial<StoredNote> = {}): StoredNote => ({
  id: 'note-1',
  title: 'Retro notes',
  content: '<p>Hello</p>',
  updated_at: '2026-12-20T10:00:00+00:00',
  events: [],
  ...over,
})

Deno.test('listEvents answers in the time zone of the person', async () => {
  const store = storeWith({ events: [event()] })

  assertEquals(await listEvents(store, { from: '2026-12-22' }, NOW), {
    time_zone: 'Europe/Warsaw',
    now: '2026-12-22T13:30:00+01:00',
    events: [
      {
        id: 'event-1',
        title: 'Front Retro',
        start: '2026-12-22T14:00:00+01:00',
        end: '2026-12-22T15:00:00+01:00',
        all_day: false,
        location: 'Room 10',
        meeting_url: 'https://meet.test/x',
        organizer: 'Lead',
        account: { name: 'Google Name', email: 'me@work.test' },
        notes: [{ id: 'note-1', title: 'Retro notes' }],
      },
    ],
    more: false,
  })
  assertEquals(store.calls.events, [{ from: '2026-12-21T23:00:00.000Z', to: '2026-12-22T23:00:00.000Z' }])
})

Deno.test('listEvents includes the last day of the range', async () => {
  const store = storeWith()
  await listEvents(store, { from: '2026-12-22', to: '2026-12-24' }, NOW)
  assertEquals(store.calls.events, [{ from: '2026-12-21T23:00:00.000Z', to: '2026-12-24T23:00:00.000Z' }])
})

Deno.test('listEvents gives all-day events as dates with the real last day', async () => {
  const trip = event({ id: 'trip', all_day: true, start_at: '2026-12-22T00:00:00+00:00', end_at: '2026-12-25T00:00:00+00:00' })
  const { events } = await listEvents(storeWith({ events: [trip] }), { from: '2026-12-22' }, NOW)

  assertEquals([events[0].start, events[0].end, events[0].all_day], ['2026-12-22', '2026-12-24', true])
})

Deno.test('listEvents leaves out all-day events that only touch the range because of the time zone', async () => {
  const yesterday = event({ id: 'y', all_day: true, start_at: '2026-12-21T00:00:00+00:00', end_at: '2026-12-22T00:00:00+00:00' })
  const tomorrow = event({ id: 't', all_day: true, start_at: '2026-12-23T00:00:00+00:00', end_at: '2026-12-24T00:00:00+00:00' })
  const { events } = await listEvents(storeWith({ events: [yesterday, tomorrow] }), { from: '2026-12-22' }, NOW)

  assertEquals(events, [])
})

Deno.test('listEvents says when there are more events than it returns', async () => {
  const many = Array.from({ length: 101 }, (_, index) => event({ id: `event-${index}` }))
  const answer = await listEvents(storeWith({ events: many }), { from: '2026-12-22' }, NOW)

  assertEquals([answer.events.length, answer.more], [100, true])
})

Deno.test('listEvents refuses dates it cannot use', async () => {
  const store = storeWith()
  const refused = (input: { from: string; to?: string }) => assertRejects(() => listEvents(store, input, NOW), AssistantInputError)

  await refused({ from: '2026-02-30' })
  await refused({ from: 'today' })
  await refused({ from: '2026-12-22', to: '2026-12-21' })
  await refused({ from: '2026-01-01', to: '2026-12-31' })
  assertEquals(store.calls.events, [])
})

Deno.test('the saved account name wins and an event of Planify has no account', async () => {
  const store = storeWith({
    events: [event(), event({ id: 'own', account: null })],
    preferences: { timeZone: 'Europe/Warsaw', accountNames: { 'acc-1': ' Work ' } },
  })
  const { events } = await listEvents(store, { from: '2026-12-22' }, NOW)

  assertEquals(events[0].account, { name: 'Work', email: 'me@work.test' })
  assertEquals('account' in events[1], false)
})

Deno.test('the label from the event colors is used when there is no saved name, a plain color is not', async () => {
  const named = async (colorName: string) => {
    const store = storeWith({ events: [event()], preferences: { eventsColors: { 'acc-1': { colorName } } } })
    return (await listEvents(store, { from: '2026-12-22' }, NOW)).events[0].account
  }

  assertEquals(await named(' University '), { name: 'University', email: 'me@work.test' })
  assertEquals(await named('Blue'), { name: 'Google Name', email: 'me@work.test' })
})

Deno.test('only an event of Planify can be changed and a cancelled one says so', async () => {
  const store = storeWith({ events: [event({ status: 'cancelled' }), event({ id: 'own', account: null })] })
  const { events } = await listEvents(store, { from: '2026-12-22', include_cancelled: true }, NOW)

  assertEquals(events.map(({ cancelled, can_be_changed }) => [cancelled, can_be_changed]), [[true, undefined], [undefined, true]])
})

Deno.test('a meeting the person declined is marked', async () => {
  const { events } = await listEvents(storeWith({ events: [event({ response_status: 'declined' }), event({ response_status: 'accepted' })] }), { from: '2026-12-22' }, NOW)

  assertEquals(events.map(({ declined }) => declined), [true, undefined])
})

Deno.test('an all-day event of Planify ends on its last day', async () => {
  const own = event({ account: null, all_day: true, start_at: '2026-12-22T00:00:00+00:00', end_at: '2026-12-24T12:00:00+00:00' })
  const { events } = await listEvents(storeWith({ events: [own] }), { from: '2026-12-22' }, NOW)

  assertEquals([events[0].start, events[0].end], ['2026-12-22', '2026-12-24'])
})

Deno.test('empty details are left out', async () => {
  const bare = event({ title: ' ', location: '', meeting_url: null, organizer: null, notes: [], description: '<p> </p>' })
  const [found] = (await listEvents(storeWith({ events: [bare] }), { from: '2026-12-22' }, NOW)).events

  assertEquals(found.title, 'Untitled event')
  assertEquals(['location' in found, 'meeting_url' in found, 'organizer' in found, 'notes' in found, 'has_description' in found], [false, false, false, false, false])
})

Deno.test('a broken time zone falls back to UTC', async () => {
  const answer = await listEvents(storeWith({ events: [event()], preferences: { timeZone: 'Mars/Base' } }), { from: '2026-12-22' }, NOW)
  assertEquals([answer.time_zone, answer.events[0].start], ['UTC', '2026-12-22T13:00:00+00:00'])
})

Deno.test('upcomingEvents starts now, keeps a running event and skips ended ones', async () => {
  const store = storeWith({
    events: [
      event({ id: 'ended', start_at: '2026-12-22T11:00:00+00:00', end_at: '2026-12-22T12:00:00+00:00' }),
      event({ id: 'running', start_at: '2026-12-22T12:00:00+00:00', end_at: '2026-12-22T13:00:00+00:00' }),
      event({ id: 'next' }),
      event({ id: 'later' }),
    ],
  })
  const answer = await upcomingEvents(store, { limit: 2 }, NOW)

  assertEquals(answer.events.map(({ id }) => id), ['running', 'next'])
  assertEquals(answer.more, true)
})

Deno.test('upcomingEvents keeps an all-day event of today in a zone where today began earlier', async () => {
  const today = event({ id: 'today', all_day: true, start_at: '2026-12-22T00:00:00+00:00', end_at: '2026-12-23T00:00:00+00:00' })
  const over = event({ id: 'over', all_day: true, start_at: '2026-12-21T00:00:00+00:00', end_at: '2026-12-22T00:00:00+00:00' })
  const answer = await upcomingEvents(storeWith({ events: [over, today] }), {}, new Date('2026-12-22T22:59:00.000Z'))

  assertEquals(answer.events.map(({ id }) => id), ['today'])
})

Deno.test('searchNotes shows the text around the match', async () => {
  const text = `${'before '.repeat(60)}the budget is 40${' after'.repeat(60)}`
  const store = storeWith({ notes: [note({ content: `<p>${text}</p>`, events: [{ id: 'event-1', title: 'Front Retro', start_at: '2026-12-22T13:00:00+00:00', all_day: false }] })] })
  const { notes } = await searchNotes(store, { query: ' Budget ' })

  assertEquals(store.calls.searches, [{ term: 'Budget', limit: 11 }])
  assertEquals(notes[0].excerpt.includes('the budget is 40'), true)
  assertEquals(notes[0].excerpt.length <= 302, true)
  assertEquals(notes[0].events, [{ id: 'event-1', title: 'Front Retro', start: '2026-12-22T14:00:00+01:00' }])
})

Deno.test('searchNotes refuses a query with nothing to look for', async () => {
  const store = storeWith()
  await assertRejects(() => searchNotes(store, { query: ' %,() ' }), AssistantInputError)
  assertEquals(store.calls.searches, [])
})

Deno.test('getNote returns the whole note as text', async () => {
  const answer = await getNote(storeWith({ notes: [note({ content: '<p>One</p><ul><li>two</li></ul>' })] }), { id: 'note-1' })
  assertEquals(answer, { id: 'note-1', title: 'Retro notes', updated: '2026-12-20T11:00:00+01:00', version: '2026-12-20T10:00:00+00:00', text: 'One\n• two', cut: false })
})

Deno.test('getNote says when a very long note is cut', async () => {
  const answer = await getNote(storeWith({ notes: [note({ content: `<p>${'a'.repeat(30_000)}</p>` })] }), { id: 'note-1' })
  assertEquals([answer.cut, answer.text.endsWith('…')], [true, true])
})

Deno.test('getNote does not say whether a note of someone else exists', async () => {
  await assertRejects(() => getNote(storeWith(), { id: 'note-9' }), AssistantInputError, 'No note with this id.')
})

Deno.test('upcomingEvents asks from the start of the local day, so today is not lost west of UTC', async () => {
  const today = event({ id: 'today', all_day: true, start_at: '2026-12-22T00:00:00+00:00', end_at: '2026-12-23T00:00:00+00:00' })
  const store = storeWith({ events: [today], preferences: { timeZone: 'America/Los_Angeles' } })
  const answer = await upcomingEvents(store, {}, new Date('2026-12-23T03:00:00.000Z'))

  assertEquals(store.calls.events[0].from, '2026-12-22T08:00:00.000Z')
  assertEquals(answer.events.map(({ id }) => id), ['today'])
})

Deno.test('lists say that there is a description without showing it', async () => {
  const store = storeWith({ events: [event({ description: '<p>Password: 123</p>' })] })
  const lists = [
    (await listEvents(store, { from: '2026-12-22' }, NOW)).events,
    (await upcomingEvents(store, {}, NOW)).events,
    (await searchEvents(store, { query: 'retro' }, NOW)).from_today,
  ]

  for (const [found] of lists) {
    assertEquals([found.has_description, 'description' in found], [true, false])
    assertEquals(JSON.stringify(found).includes('Password'), false)
  }
})

Deno.test('getEvent returns the whole event with its description', async () => {
  const store = storeWith({ events: [event({ description: `<p>${'a'.repeat(3000)}</p>` })] })
  const answer = await getEvent(store, { id: 'event-1' })

  assertEquals([answer.time_zone, answer.event.title, answer.event.description?.length], ['Europe/Warsaw', 'Front Retro', 3000])
  assertEquals('has_description' in answer.event, false)
  await assertRejects(() => getEvent(store, { id: 'event-9' }), AssistantInputError, 'No event with this id.')
})

Deno.test('getEvent cuts a very long description', async () => {
  const { event: found } = await getEvent(storeWith({ events: [event({ description: 'a'.repeat(30_000) })] }), { id: 'event-1' })
  assertEquals(found.description, `${'a'.repeat(10_000)}…`)
})

Deno.test('searchEvents keeps what is ahead apart from what is over', async () => {
  const store = storeWith({ events: [event({ id: 'next' }), event({ id: 'later' })], past: [event({ id: 'last' })] })
  const answer = await searchEvents(store, { query: ' Front, weekly ', limit: 2 }, NOW)

  assertEquals(store.calls.eventSearches, [{ term: 'Front weekly', today: '2026-12-21T23:00:00.000Z', limit: 3, includeCancelled: false }])
  assertEquals([answer.time_zone, answer.now], ['Europe/Warsaw', '2026-12-22T13:30:00+01:00'])
  assertEquals([answer.from_today.map(({ id }) => id), answer.before_today.map(({ id }) => id), answer.more], [['next', 'later'], ['last'], false])
})

Deno.test('searchEvents says when there is more on either side', async () => {
  const three = [event({ id: '1' }), event({ id: '2' }), event({ id: '3' })]
  const answer = await searchEvents(storeWith({ past: three }), { query: 'x', limit: 2 }, NOW)

  assertEquals([answer.from_today.length, answer.before_today.length, answer.more], [0, 2, true])
})

Deno.test('searchEvents refuses a query with nothing to look for', async () => {
  const store = storeWith()
  await assertRejects(() => searchEvents(store, { query: ' %,() ' }, NOW), AssistantInputError)
  assertEquals(store.calls.eventSearches, [])
})

Deno.test('searchEvents counts an all-day event of yesterday as over', async () => {
  const yesterday = event({ id: 'y', all_day: true, start_at: '2026-12-21T00:00:00+00:00', end_at: '2026-12-22T00:00:00+00:00' })
  const answer = await searchEvents(storeWith({ events: [yesterday, event()], past: [event({ id: 'older' })] }), { query: 'x' }, NOW)

  assertEquals([answer.from_today.map(({ id }) => id), answer.before_today.map(({ id }) => id)], [['event-1'], ['y', 'older']])
})
