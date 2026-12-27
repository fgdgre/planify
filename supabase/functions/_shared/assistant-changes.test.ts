import { assertEquals, assertRejects } from 'jsr:@std/assert@1'
import {
  changeNoteLinks,
  createEvent,
  createNote,
  explainRefusal,
  removeCancelledEvent,
  replaceInNote,
  undoChange,
  updateEvent,
  updateNote,
} from './assistant-changes.ts'
import { AssistantInputError, type AssistantStore, type StoredEvent, type StoredNote } from './assistant-tools.ts'

const own = (over: Partial<StoredEvent> = {}): StoredEvent => ({
  id: 'own',
  title: 'Gym',
  start_at: '2026-12-24T17:00:00+00:00',
  end_at: '2026-12-24T18:30:00+00:00',
  all_day: false,
  status: 'confirmed',
  response_status: null,
  location: null,
  meeting_url: null,
  description: null,
  organizer: null,
  account: null,
  notes: [],
  ...over,
})

const VERSION = '2026-12-23T16:49:01.123456+00:00'

const saved = (over: Partial<StoredNote> = {}): StoredNote => ({
  id: 'own',
  title: 'Retro',
  content: '<p>First</p><p>Second</p>',
  updated_at: VERSION,
  events: [{ id: 'e1', title: 'Front weekly', start_at: '2026-12-24T13:00:00+00:00', all_day: false }],
  ...over,
})

const storeWith = (event: StoredEvent | null = own(), outcome = 'restored', note = saved()) => {
  const calls: { name: string; input: Record<string, unknown> }[] = []
  const store: AssistantStore = {
    preferences: () => Promise.resolve({ timeZone: 'Europe/Warsaw' }),
    eventsBetween: () => Promise.resolve([]),
    searchNotes: () => Promise.resolve([]),
    searchEvents: () => Promise.resolve({ fromToday: [], beforeToday: [] }),
    findNote: () => Promise.resolve(note),
    findEvent: () => Promise.resolve(event),
    change: (name, input) => {
      calls.push({ name, input })
      return Promise.resolve({ id: 'own', change_id: 'change-1', removed: 3, event_ids: ['e1'] })
    },
    restore: () => Promise.resolve(outcome),
  }

  return { store, calls }
}

const created = async (input: { start: string; end?: string }) => {
  const { store, calls } = storeWith()
  await createEvent(store, { title: 'Gym', ...input })
  const { new_start, new_end, new_all_day } = calls[0]!.input
  return [new_start, new_end, new_all_day]
}

const updated = async (input: { start?: string; end?: string }, event = own()) => {
  const { store, calls } = storeWith(event)
  await updateEvent(store, { id: 'own', ...input })
  const { start_at, end_at, all_day } = calls[0]!.input.changes as Record<string, unknown>
  return [start_at, end_at, all_day]
}

Deno.test('createEvent reads times on the clock of the person', async () => {
  assertEquals(await created({ start: '2026-12-24T18:00' }), ['2026-12-24T17:00:00.000Z', '2026-12-24T18:00:00.000Z', false])
  assertEquals(await created({ start: '2026-07-01T18:00', end: '2026-07-01T18:15' }), ['2026-07-01T16:00:00.000Z', '2026-07-01T16:15:00.000Z', false])
  assertEquals(await created({ start: '2026-12-24T18:00:00-05:00' }), ['2026-12-24T23:00:00.000Z', '2026-12-25T00:00:00.000Z', false])
})

Deno.test('createEvent keeps the days of an all-day event', async () => {
  assertEquals(await created({ start: '2026-12-24' }), ['2026-12-24T00:00:00.000Z', '2026-12-24T12:00:00.000Z', true])
  assertEquals(await created({ start: '2026-12-24', end: '2026-12-26' }), ['2026-12-24T00:00:00.000Z', '2026-12-26T12:00:00.000Z', true])
})

Deno.test('createEvent refuses times it cannot use', async () => {
  const wrong = [
    { start: 'tomorrow' },
    { start: '2026-02-30' },
    { start: '2026-02-30T10:00' },
    { start: '2026-12-24T25:00' },
    { start: '2026-12-24T10:00', end: '2026-12-24' },
    { start: '2026-12-24T10:00', end: '2026-12-24T09:00' },
  ]
  for (const input of wrong) await assertRejects(() => created(input), AssistantInputError)
})

Deno.test('updateEvent with only a new start keeps the length', async () => {
  assertEquals(await updated({ start: '2026-12-25T10:00' }), ['2026-12-25T09:00:00.000Z', '2026-12-25T10:30:00.000Z', false])

  const trip = own({ all_day: true, start_at: '2026-12-24T00:00:00+00:00', end_at: '2026-12-26T12:00:00+00:00' })
  assertEquals(await updated({ start: '2026-12-30' }, trip), ['2026-12-30T00:00:00.000Z', '2027-01-01T12:00:00.000Z', true])
})

Deno.test('updateEvent with only a new end keeps the start', async () => {
  assertEquals(await updated({ end: '2026-12-24T20:00' }), ['2026-12-24T17:00:00.000Z', '2026-12-24T19:00:00.000Z', false])
})

Deno.test('updateEvent can turn an event into an all-day one and back', async () => {
  assertEquals(await updated({ start: '2026-12-24' }), ['2026-12-24T00:00:00.000Z', '2026-12-24T12:00:00.000Z', true])

  const day = own({ all_day: true, start_at: '2026-12-24T00:00:00+00:00', end_at: '2026-12-24T12:00:00+00:00' })
  assertEquals(await updated({ start: '2026-12-24T10:00' }, day), ['2026-12-24T09:00:00.000Z', '2026-12-24T10:00:00.000Z', false])
})

Deno.test('updateEvent sends only what was given', async () => {
  const { store, calls } = storeWith()
  await updateEvent(store, { id: 'own', location: '' })

  assertEquals(calls, [{ name: 'assistant_update_event', input: { target_event_id: 'own', changes: { location: '' } } }])
  await assertRejects(() => updateEvent(store, { id: 'own' }), AssistantInputError, 'Say what to change')
})

Deno.test('updateEvent leaves a Google event alone', async () => {
  const { store, calls } = storeWith(own({ account: { id: 'a', email: 'a@b.test', display_name: null } }))

  await assertRejects(() => updateEvent(store, { id: 'own', title: 'x' }), AssistantInputError, 'Google Calendar')
  assertEquals(calls, [])
})

Deno.test('updateNote adds to the end unless told to replace', async () => {
  const { store, calls } = storeWith()
  await updateNote(store, { id: 'n', text: 'More' })
  await updateNote(store, { id: 'n', title: 'New', text: 'All', mode: 'replace', version: VERSION })
  await updateNote(store, { id: 'n', title: 'New' })

  assertEquals(calls.map(({ input }) => [input.new_title, input.new_content, input.append]), [
    [null, '<p>More</p>', true],
    ['New', '<p>All</p>', false],
    ['New', null, true],
  ])
})

Deno.test('changeNoteLinks links, unlinks and needs at least one event', async () => {
  const { store, calls } = storeWith()
  await changeNoteLinks(store, { note_id: 'n', link_event_ids: ['a', 'b'], unlink_event_ids: ['c'] })

  assertEquals(calls[0]!.input, { target_note_id: 'n', add_event_ids: ['a', 'b'], remove_event_ids: ['c'] })
  await assertRejects(() => changeNoteLinks(store, { note_id: 'n' }), AssistantInputError)
})

Deno.test('removeCancelledEvent says how many events went', async () => {
  assertEquals(await removeCancelledEvent(storeWith().store, { id: 'x' }), { changed: true, change_id: 'change-1', removed_events: 3 })
})

Deno.test('undoChange explains why nothing was restored', async () => {
  assertEquals(await undoChange(storeWith().store, { change_id: 'x' }), { restored: true })
  await assertRejects(() => undoChange(storeWith(own(), 'gone').store, { change_id: 'x' }), AssistantInputError, 'deleted later')
  await assertRejects(() => undoChange(storeWith(own(), 'not_found').store, { change_id: 'x' }), AssistantInputError, 'Nothing to undo')
})

Deno.test('only known refusals are explained', () => {
  assertEquals(explainRefusal('relation secrets does not exist'), null)
  assertEquals(explainRefusal('changes_not_allowed')?.includes('Settings, Integrations, AI assistants'), true)
})

const SHOWN_NOTE = {
  id: 'own',
  title: 'Retro',
  updated: '2026-12-23T17:49:01+01:00',
  version: VERSION,
  text: 'First\nSecond',
  cut: false,
  events: [{ id: 'e1', title: 'Front weekly', start: '2026-12-24T14:00:00+01:00' }],
}

Deno.test('every change to a note answers with the saved note', async () => {
  const { store } = storeWith()
  const answers = [
    await createNote(store, { title: 'Retro' }),
    await updateNote(store, { id: 'own', text: 'Second' }),
    await replaceInNote(store, { id: 'own', find: 'a', text: 'Second' }),
    await changeNoteLinks(store, { note_id: 'own', link_event_ids: ['e1'] }),
  ]

  for (const answer of answers) assertEquals(answer, { changed: true, change_id: 'change-1', note: SHOWN_NOTE })
})

Deno.test('a change to a long note answers with the part that changed', async () => {
  const content = `<p>${'start '.repeat(2000)}</p><p>new words</p><p>${'end '.repeat(2000)}</p><p>last line</p>`
  const { store } = storeWith(own(), 'restored', saved({ content }))

  const edited = (await replaceInNote(store, { id: 'own', find: 'old', text: 'new words' })).note as typeof SHOWN_NOTE
  assertEquals([edited.text.includes('new words'), edited.text.includes('last line'), edited.cut], [true, false, true])
  assertEquals(edited.text.length < 4100, true)

  const added = (await updateNote(store, { id: 'own', text: '- last line' })).note as typeof SHOWN_NOTE
  assertEquals([added.text.endsWith('last line'), added.cut, added.text.length < 4100], [true, true, true])
})

Deno.test('replaceInNote sends the words as they are', async () => {
  const { store, calls } = storeWith()
  await replaceInNote(store, { id: 'own', find: 'a < b', text: '' })

  assertEquals(calls, [{ name: 'assistant_replace_in_note', input: { target_note_id: 'own', find_text: 'a < b', new_text: '' } }])
})

Deno.test('updateNote writes over a note only with the version that was read', async () => {
  const { store, calls } = storeWith()

  await assertRejects(() => updateNote(store, { id: 'own', text: 'x', mode: 'replace' }), AssistantInputError, 'version')
  await assertRejects(() => updateNote(store, { id: 'own', text: 'x', mode: 'replace', version: 'latest' }), AssistantInputError, 'version')
  assertEquals(calls, [])

  await updateNote(store, { id: 'own', text: 'x', mode: 'replace', version: VERSION })
  assertEquals(calls[0]!.input, { target_note_id: 'own', new_title: null, new_content: '<p>x</p>', append: false, expected_version: VERSION })
})

Deno.test('refusals about the words of a note say what to do next', () => {
  assertEquals(explainRefusal('text_not_found')?.includes('exactly'), true)
  assertEquals(explainRefusal('text_repeats')?.includes('more'), true)
  assertEquals(explainRefusal('text_in_link')?.includes('link'), true)
  assertEquals(explainRefusal('changed_since')?.includes('Read it again'), true)
})

Deno.test('a saved change is not reported as failed when reading it back fails', async () => {
  const down = () => Promise.reject(new Error('database is down'))
  const { store } = storeWith()

  assertEquals(await updateNote({ ...store, findNote: down }, { id: 'own', text: 'x' }), { changed: true, change_id: 'change-1', note: { id: 'own' } })
  assertEquals(await createEvent({ ...store, findEvent: down }, { title: 'Gym', start: '2026-12-24' }), { changed: true, change_id: 'change-1', event: { id: 'own' } })
})

Deno.test('a limit is explained with the words of the database', () => {
  const full = 'You have reached the limit of 5,000 notes. Delete some to add new ones.'
  assertEquals(explainRefusal(full, 'PT413'), full)
  assertEquals(explainRefusal('duplicate key value', '23505'), null)
})
