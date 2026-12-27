import { noteToPlainText } from './telegram-note.ts'
import { dayBounds, formatLocalIso, localDate, resolveTimeZone, shiftDate } from './telegram-time.ts'

const DAY_MS = 86_400_000
const MAX_RANGE_DAYS = 62
const UPCOMING_DAYS = 60
const MAX_DESCRIPTION_LENGTH = 10_000
const MAX_NOTE_LENGTH = 20_000
const EXCERPT_LENGTH = 300
const EXCERPT_LEAD = 100
const CHANGED_PART_LENGTH = 4000

export const MAX_LISTED_EVENTS = 100
export const MAX_UPCOMING_EVENTS = 20
export const DEFAULT_UPCOMING_EVENTS = 5
export const MAX_FOUND_NOTES = 20
export const DEFAULT_FOUND_NOTES = 10
export const MAX_FOUND_EVENTS = 20
export const DEFAULT_FOUND_EVENTS = 5
const COLOR_NAMES = ['red', 'green', 'blue', 'gray']

export class AssistantInputError extends Error {}

export type StoredEvent = {
  id: string
  title: string | null
  start_at: string
  end_at: string
  all_day: boolean
  status: string
  response_status: string | null
  location: string | null
  meeting_url: string | null
  description: string | null
  organizer: string | null
  account: { id: string; email: string; display_name: string | null } | null
  notes: { id: string; title: string }[]
}

export type StoredNote = {
  id: string
  title: string
  content: string
  updated_at: string
  events: { id: string; title: string | null; start_at: string; all_day: boolean }[]
}

export type ChangeName =
  | 'assistant_create_event'
  | 'assistant_update_event'
  | 'assistant_delete_event'
  | 'assistant_remove_cancelled_event'
  | 'assistant_create_note'
  | 'assistant_update_note'
  | 'assistant_replace_in_note'
  | 'assistant_delete_note'
  | 'assistant_change_note_links'

export type ChangeResult = { id: string; change_id: string | null; removed?: number; event_ids?: string[] }

export type EventSearch = { today: Date; limit: number; includeCancelled: boolean }

export type AssistantStore = {
  preferences: () => Promise<Record<string, unknown>>
  eventsBetween: (from: Date, to: Date, includeCancelled?: boolean) => Promise<StoredEvent[]>
  searchEvents: (term: string, search: EventSearch) => Promise<{ fromToday: StoredEvent[]; beforeToday: StoredEvent[] }>
  searchNotes: (term: string, limit: number) => Promise<StoredNote[]>
  findNote: (id: string) => Promise<StoredNote | null>
  findEvent: (id: string) => Promise<StoredEvent | null>
  change: (name: ChangeName, input: Record<string, unknown>) => Promise<ChangeResult>
  restore: (changeId: string) => Promise<string>
}

const eventTitle = (title: string | null) => title?.trim() || 'Untitled event'

const filled = <T extends Record<string, unknown>>(fields: T) =>
  Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value != null && value !== '' && !(Array.isArray(value) && !value.length)),
  ) as { [Key in keyof T]?: NonNullable<T[Key]> }

export const readDate = (value: string): string => {
  const day = new Date(`${value}T00:00:00.000Z`)
  const isDate = /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value)
  if (!isDate) throw new AssistantInputError(`"${value}" is not a date. Use YYYY-MM-DD.`)

  return value
}

const describe = (description: string | null): string => {
  const source = description?.trim() ?? ''
  if (/<[a-z][^<>]*>/i.test(source)) return noteToPlainText(source, MAX_DESCRIPTION_LENGTH)

  return source.length > MAX_DESCRIPTION_LENGTH ? `${source.slice(0, MAX_DESCRIPTION_LENGTH)}…` : source
}

const asRecord = (value: unknown) => (value && typeof value === 'object' ? (value as Record<string, unknown>) : {})

const nameIn = (value: unknown) => (typeof value === 'string' && value.trim()) || null

export const readPreferences = async (store: AssistantStore) => {
  const { timeZone, accountNames, eventsColors } = await store.preferences()
  const names = asRecord(accountNames)
  const colors = asRecord(eventsColors)

  const labelOf = (accountId: string) => {
    const label = nameIn(asRecord(colors[accountId]).colorName)
    return label && !COLOR_NAMES.includes(label.toLowerCase()) ? label : null
  }

  return {
    timeZone: resolveTimeZone(timeZone),
    nameOf: (account: NonNullable<StoredEvent['account']>) =>
      nameIn(names[account.id]) ?? labelOf(account.id) ?? nameIn(account.display_name),
  }
}

export type Preferences = Awaited<ReturnType<typeof readPreferences>>

const lastDay = (event: Pick<StoredEvent, 'start_at' | 'end_at'>): string => {
  const start = event.start_at.slice(0, 10)
  const endsAtMidnight = new Date(event.end_at).toISOString().endsWith('T00:00:00.000Z')
  const last = shiftDate(event.end_at.slice(0, 10), endsAtMidnight ? -1 : 0)

  return last > start ? last : start
}

const showBasics = (event: StoredEvent, { timeZone, nameOf }: Preferences) => ({
  id: event.id,
  title: eventTitle(event.title),
  start: event.all_day ? event.start_at.slice(0, 10) : formatLocalIso(event.start_at, timeZone),
  end: event.all_day ? lastDay(event) : formatLocalIso(event.end_at, timeZone),
  all_day: event.all_day,
  ...filled({
    cancelled: event.status === 'cancelled' || null,
    declined: event.response_status === 'declined' || null,
    can_be_changed: event.account ? null : true,
    location: event.location?.trim(),
    meeting_url: event.meeting_url,
    organizer: event.organizer?.trim(),
    account: event.account && { ...filled({ name: nameOf(event.account) }), email: event.account.email },
    notes: event.notes,
  }),
})

export const showEvent = (event: StoredEvent, preferences: Preferences) => ({
  ...showBasics(event, preferences),
  ...filled({ description: describe(event.description) }),
})

const showInList = (event: StoredEvent, preferences: Preferences) => ({
  ...showBasics(event, preferences),
  ...filled({ has_description: describe(event.description) ? true : null }),
})

const showEvents = (events: StoredEvent[], limit: number, preferences: Preferences, now: Date) => ({
  time_zone: preferences.timeZone,
  now: formatLocalIso(now.toISOString(), preferences.timeZone),
  events: events.slice(0, limit).map((event) => showInList(event, preferences)),
  more: events.length > limit,
})

export async function listEvents(store: AssistantStore, input: { from: string; to?: string; include_cancelled?: boolean }, now: Date) {
  const from = readDate(input.from)
  const to = readDate(input.to ?? input.from)

  if (to < from) throw new AssistantInputError('"to" must not be before "from".')
  if (Date.parse(to) - Date.parse(from) >= MAX_RANGE_DAYS * DAY_MS) {
    throw new AssistantInputError(`Ask for at most ${MAX_RANGE_DAYS} days at a time.`)
  }

  const preferences = await readPreferences(store)
  const events = await store.eventsBetween(dayBounds(from, preferences.timeZone).from, dayBounds(to, preferences.timeZone).to, input.include_cancelled)
  const inRange = events.filter((event) => !event.all_day || (event.start_at.slice(0, 10) <= to && lastDay(event) >= from))

  return showEvents(inRange, MAX_LISTED_EVENTS, preferences, now)
}

export async function upcomingEvents(store: AssistantStore, input: { limit?: number }, now: Date) {
  const preferences = await readPreferences(store)
  const today = localDate(now, preferences.timeZone)
  const events = await store.eventsBetween(dayBounds(today, preferences.timeZone).from, new Date(now.getTime() + UPCOMING_DAYS * DAY_MS))
  const ahead = events.filter((event) => (event.all_day ? lastDay(event) >= today : Date.parse(event.end_at) > now.getTime()))

  return showEvents(ahead, input.limit ?? DEFAULT_UPCOMING_EVENTS, preferences, now)
}

export async function getEvent(store: AssistantStore, input: { id: string }) {
  const event = await store.findEvent(input.id)
  if (!event) throw new AssistantInputError('No event with this id.')

  const preferences = await readPreferences(store)
  return { time_zone: preferences.timeZone, event: showEvent(event, preferences) }
}

const excerptOf = (text: string, term: string): string => {
  const line = text.replace(/\s+/g, ' ').trim()
  const found = line.toLowerCase().indexOf(term.toLowerCase())
  const start = found > EXCERPT_LEAD ? found - EXCERPT_LEAD : 0
  const end = start + EXCERPT_LENGTH

  return `${start ? '…' : ''}${line.slice(start, end)}${end < line.length ? '…' : ''}`
}

const showLinkedEvents = (events: StoredNote['events'], timeZone: string) =>
  events.map((event) => ({
    id: event.id,
    title: eventTitle(event.title),
    start: event.all_day ? event.start_at.slice(0, 10) : formatLocalIso(event.start_at, timeZone),
  }))

const toSearchTerm = (query: string) => query.replace(/[%,()"\\*]/g, ' ').replace(/\s+/g, ' ').trim()

const readSearchTerm = (query: string): string => {
  const term = toSearchTerm(query)
  if (!term) throw new AssistantInputError('Give a word or a phrase to look for.')

  return term
}

export async function searchEvents(store: AssistantStore, input: { query: string; limit?: number; include_cancelled?: boolean }, now: Date) {
  const term = readSearchTerm(input.query)
  const limit = input.limit ?? DEFAULT_FOUND_EVENTS
  const preferences = await readPreferences(store)
  const today = localDate(now, preferences.timeZone)
  const found = await store.searchEvents(term, {
    today: dayBounds(today, preferences.timeZone).from,
    limit: limit + 1,
    includeCancelled: input.include_cancelled ?? false,
  })

  const isOver = (event: StoredEvent) => event.all_day && lastDay(event) < today
  const ahead = found.fromToday.filter((event) => !isOver(event))
  const over = [...found.fromToday.filter(isOver).reverse(), ...found.beforeToday]
  const show = (events: StoredEvent[]) => events.slice(0, limit).map((event) => showInList(event, preferences))

  return {
    time_zone: preferences.timeZone,
    now: formatLocalIso(now.toISOString(), preferences.timeZone),
    from_today: show(ahead),
    before_today: show(over),
    more: found.fromToday.length > limit || over.length > limit,
  }
}

export async function searchNotes(store: AssistantStore, input: { query: string; limit?: number }) {
  const term = readSearchTerm(input.query)

  const limit = input.limit ?? DEFAULT_FOUND_NOTES
  const { timeZone } = await readPreferences(store)
  const found = await store.searchNotes(term, limit + 1)

  return {
    notes: found.slice(0, limit).map((note) => ({
      id: note.id,
      title: note.title,
      updated: formatLocalIso(note.updated_at, timeZone),
      excerpt: excerptOf(noteToPlainText(note.content, MAX_NOTE_LENGTH), term),
      ...filled({ events: showLinkedEvents(note.events, timeZone) }),
    })),
    more: found.length > limit,
  }
}

const showNote = (note: StoredNote, timeZone: string, { text, cut }: { text: string; cut: boolean }) => ({
  id: note.id,
  title: note.title,
  updated: formatLocalIso(note.updated_at, timeZone),
  version: note.updated_at,
  text,
  cut,
  ...filled({ events: showLinkedEvents(note.events, timeZone) }),
})

const findNote = async (store: AssistantStore, id: string): Promise<StoredNote> => {
  const note = await store.findNote(id)
  if (!note) throw new AssistantInputError('No note with this id.')

  return note
}

export async function getNote(store: AssistantStore, input: { id: string }) {
  const note = await findNote(store, input.id)
  const { timeZone } = await readPreferences(store)
  const text = noteToPlainText(note.content, MAX_NOTE_LENGTH)

  return showNote(note, timeZone, { text, cut: text.length > MAX_NOTE_LENGTH })
}

const partOf = (text: string, changed: string | 'end') => {
  if (text.length <= CHANGED_PART_LENGTH) return { text, cut: false }

  const found = changed === 'end' ? text.length : Math.max(0, text.indexOf(changed))
  const start = Math.min(Math.max(0, found - CHANGED_PART_LENGTH / 2), text.length - CHANGED_PART_LENGTH)
  const end = start + CHANGED_PART_LENGTH

  return { text: `${start ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`, cut: true }
}

export async function showChangedNote(store: AssistantStore, id: string, changed: string | 'end' = '') {
  const note = await store.findNote(id)
  if (!note) return { id }

  const { timeZone } = await readPreferences(store)
  return showNote(note, timeZone, partOf(noteToPlainText(note.content, Number.MAX_SAFE_INTEGER), changed))
}
