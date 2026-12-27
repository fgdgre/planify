import {
  AssistantInputError,
  type AssistantStore,
  type ChangeResult,
  type Preferences,
  type StoredEvent,
  readDate,
  readPreferences,
  showChangedNote,
  showEvent,
} from './assistant-tools.ts'
import { textToNoteHtml } from './note-html.ts'
import { fromWallClock } from './telegram-time.ts'

const HOUR_MS = 3_600_000
const LOCAL_TIME = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/
const NOTE_VERSION = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/
const TIME_WITH_OFFSET = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?(Z|[+-]\d{2}:\d{2})$/

const REFUSALS: Record<string, string> = {
  changes_not_allowed:
    'This assistant may only read. The person can allow changes in Planify: Settings, Integrations, AI assistants. Do not try again until they say it is done.',
  google_event: 'This event comes from Google Calendar, so Planify cannot change it. Only events with can_be_changed can be changed. Notes can be linked to any event.',
  not_found: 'No event or note with this id.',
  not_cancelled: 'No cancelled event with this id. Only cancelled events can be removed this way.',
  bad_time: 'The end must not be before the start.',
  no_title: 'A note needs a title.',
  too_long: 'The text is too long.',
  too_many: 'Give at most 50 ids at a time.',
  text_not_found:
    'These words are not in the note exactly as given. Copy them from get_note, without the bullet or number, and take them from one line. Words with different formatting, like half in bold, are changed one part at a time.',
  text_repeats: 'These words are in the note more than once. Give more of the text around them.',
  text_in_link: 'These words are part of a link, so changing them would leave the old address behind. Add the new link to the note, or ask the person to change it in Planify.',
  changed_since: 'The note was changed after you read it. Read it again with get_note and repeat the change on the new text.',
  bad_content: 'The text of the note could not be saved. Send plain text.',
}

const OVER_LIMIT = 'PT413'

export const explainRefusal = (message: string, code?: string): string | null => (code === OVER_LIMIT ? message : REFUSALS[message] ?? null)

export type EventInput = {
  title?: string
  start?: string
  end?: string
  location?: string
  description?: string
}

type Moment = { allDay: boolean; at: Date }

const readMoment = (value: string, timeZone: string): Moment => {
  if (value.length === 10) return { allDay: true, at: new Date(`${readDate(value)}T00:00:00.000Z`) }

  const match = LOCAL_TIME.exec(value) ?? TIME_WITH_OFFSET.exec(value)
  if (!match) throw new AssistantInputError(`"${value}" is not a time. Use YYYY-MM-DDTHH:MM, or YYYY-MM-DD for an all-day event.`)
  readDate(match[1]!)

  return { allDay: false, at: LOCAL_TIME.test(value) ? fromWallClock(value, timeZone) : new Date(value) }
}

const lastDayEnd = (day: Date) => new Date(day.getTime() + 12 * HOUR_MS)

const readPeriod = (start: string, end: string | undefined, timeZone: string, length = HOUR_MS) => {
  const from = readMoment(start, timeZone)
  const to = end === undefined ? { allDay: from.allDay, at: from.allDay ? from.at : new Date(from.at.getTime() + length) } : readMoment(end, timeZone)

  if (from.allDay !== to.allDay) throw new AssistantInputError('Give both the start and the end as dates, or both as times.')
  if (to.at < from.at) throw new AssistantInputError(REFUSALS.bad_time)

  return { start: from.at.toISOString(), end: (to.allDay ? lastDayEnd(to.at) : to.at).toISOString(), allDay: from.allDay }
}

const findOwnEvent = async (store: AssistantStore, id: string): Promise<StoredEvent> => {
  const event = await store.findEvent(id)
  if (!event) throw new AssistantInputError(REFUSALS.not_found)
  if (event.account) throw new AssistantInputError(REFUSALS.google_event)

  return event
}

const showChange = (result: ChangeResult) => ({ changed: result.change_id !== null, change_id: result.change_id })

const readBack = async <T>(id: string, read: () => Promise<T>): Promise<T | { id: string }> => {
  try {
    return await read()
  } catch (error) {
    console.error('[mcp] saved, but could not be read back:', error)
    return { id }
  }
}

const showSavedEvent = async (store: AssistantStore, result: ChangeResult, preferences: Preferences) => {
  const event = await readBack(result.id, async () => {
    const saved = await store.findEvent(result.id)
    return saved ? showEvent(saved, preferences) : { id: result.id }
  })

  return { ...showChange(result), event }
}

export async function createEvent(store: AssistantStore, input: EventInput & { title: string; start: string; note_ids?: string[] }) {
  const preferences = await readPreferences(store)
  const { start, end, allDay } = readPeriod(input.start, input.end, preferences.timeZone)
  const result = await store.change('assistant_create_event', {
    new_title: input.title,
    new_start: start,
    new_end: end,
    new_all_day: allDay,
    new_location: input.location ?? null,
    new_description: input.description ?? null,
    note_ids: input.note_ids ?? [],
  })

  return showSavedEvent(store, result, preferences)
}

const readNewPeriod = (event: StoredEvent, input: EventInput, preferences: Preferences) => {
  if (input.start === undefined && input.end === undefined) return {}

  const shown = showEvent(event, preferences)
  const changesKind = input.start !== undefined && (input.start.length === 10) !== event.all_day
  const length = Date.parse(event.end_at) - Date.parse(event.start_at)
  const movedEnd = input.start !== undefined && input.end === undefined && event.all_day && !changesKind
    ? new Date(Date.parse(`${readDate(input.start)}T00:00:00.000Z`) + Date.parse(shown.end) - Date.parse(shown.start)).toISOString().slice(0, 10)
    : input.end
  const period = readPeriod(input.start ?? shown.start, movedEnd, preferences.timeZone, changesKind ? undefined : length)

  return { start_at: period.start, end_at: period.end, all_day: period.allDay }
}

export async function updateEvent(store: AssistantStore, input: EventInput & { id: string }) {
  const { title, location, description } = input
  const preferences = await readPreferences(store)
  const event = await findOwnEvent(store, input.id)
  const changes = Object.fromEntries(
    Object.entries({ title, location, description, ...readNewPeriod(event, input, preferences) }).filter(([, value]) => value !== undefined),
  )
  if (!Object.keys(changes).length) throw new AssistantInputError('Say what to change.')

  return showSavedEvent(store, await store.change('assistant_update_event', { target_event_id: input.id, changes }), preferences)
}

export async function deleteEvent(store: AssistantStore, input: { id: string }) {
  return { ...showChange(await store.change('assistant_delete_event', { target_event_id: input.id })), deleted: input.id }
}

export async function removeCancelledEvent(store: AssistantStore, input: { id: string }) {
  const result = await store.change('assistant_remove_cancelled_event', { target_event_id: input.id })
  return { ...showChange(result), removed_events: result.removed ?? 0 }
}

export async function createNote(store: AssistantStore, input: { title: string; text?: string; event_ids?: string[] }) {
  const result = await store.change('assistant_create_note', {
    new_title: input.title,
    new_content: textToNoteHtml(input.text ?? ''),
    event_ids: input.event_ids ?? [],
  })

  return { ...showChange(result), note: await readBack(result.id, () => showChangedNote(store, result.id)) }
}

export async function updateNote(
  store: AssistantStore,
  input: { id: string; title?: string; text?: string; mode?: 'append' | 'replace'; version?: string },
) {
  if (input.title === undefined && input.text === undefined) throw new AssistantInputError('Say what to change.')

  const writesOver = input.mode === 'replace' && input.text !== undefined
  if (writesOver && !input.version) {
    throw new AssistantInputError('To write over a note, read it with get_note first and send its version. To change a few words, use replace_in_note.')
  }
  if (input.version !== undefined && !NOTE_VERSION.test(input.version)) {
    throw new AssistantInputError('Send the version exactly as get_note gave it.')
  }

  const result = await store.change('assistant_update_note', {
    target_note_id: input.id,
    new_title: input.title ?? null,
    new_content: input.text === undefined ? null : textToNoteHtml(input.text),
    append: input.mode !== 'replace',
    expected_version: input.version ?? null,
  })

  return { ...showChange(result), note: await readBack(result.id, () => showChangedNote(store, result.id, writesOver ? '' : 'end')) }
}

export async function replaceInNote(store: AssistantStore, input: { id: string; find: string; text: string }) {
  const result = await store.change('assistant_replace_in_note', {
    target_note_id: input.id,
    find_text: input.find,
    new_text: input.text,
  })

  return { ...showChange(result), note: await readBack(result.id, () => showChangedNote(store, result.id, input.text.trim().split('\n')[0])) }
}

export async function deleteNote(store: AssistantStore, input: { id: string }) {
  return { ...showChange(await store.change('assistant_delete_note', { target_note_id: input.id })), deleted: input.id }
}

export async function changeNoteLinks(
  store: AssistantStore,
  input: { note_id: string; link_event_ids?: string[]; unlink_event_ids?: string[] },
) {
  const add = input.link_event_ids ?? []
  const remove = input.unlink_event_ids ?? []
  if (!add.length && !remove.length) throw new AssistantInputError('Give the events to link or to unlink.')

  const result = await store.change('assistant_change_note_links', {
    target_note_id: input.note_id,
    add_event_ids: add,
    remove_event_ids: remove,
  })

  return { ...showChange(result), note: await readBack(result.id, () => showChangedNote(store, result.id)) }
}

export async function undoChange(store: AssistantStore, input: { change_id: string }) {
  const outcome = await store.restore(input.change_id)
  if (outcome === 'account_gone') throw new AssistantInputError('The Google account of this event is no longer connected, so it cannot be restored.')
  if (outcome === 'gone') throw new AssistantInputError('The event or note was deleted later. Restore that deletion first.')
  if (outcome !== 'restored') {
    throw new AssistantInputError('Nothing to undo with this id. You can undo only your own edits and deletions, once, for 30 days.')
  }

  return { restored: true }
}
