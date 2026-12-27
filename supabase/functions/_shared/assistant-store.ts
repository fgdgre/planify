import type { createUserClient } from './google.ts'
import { explainRefusal } from './assistant-changes.ts'
import { AssistantInputError, type AssistantStore, type ChangeResult, type StoredEvent, type StoredNote } from './assistant-tools.ts'

type UserClient = ReturnType<typeof createUserClient>

type EventRow = Omit<StoredEvent, 'organizer' | 'account' | 'notes'> & {
  organizer_name: string | null
  organizer_email: string | null
  creator_email: string | null
  google_accounts: StoredEvent['account']
  note_events: { notes: { id: string; title: string } | null }[]
}

type NoteRow = Omit<StoredNote, 'events'> & {
  note_events: { calendar_events: StoredNote['events'][number] | null }[]
}

const MAX_EVENT_ROWS = 500
const EVENT_COLUMNS = `id, title, start_at, end_at, all_day, status, response_status, location, meeting_url, description,
  organizer_name, organizer_email, creator_email, google_accounts(id, email, display_name), note_events(notes(id, title))`
const NOTE_COLUMNS = 'id, title, content, updated_at, note_events(calendar_events(id, title, start_at, all_day))'

const ensure = (error: { message: string } | null) => {
  if (error) throw new Error(error.message)
}

const ensureChanged = (error: { message: string; code?: string } | null) => {
  const reason = error && explainRefusal(error.message, error.code)
  if (reason) throw new AssistantInputError(reason)
  ensure(error)
}

const isPresent = <T>(value: T | null): value is T => value !== null

const toEvent = ({ organizer_name, organizer_email, creator_email, google_accounts, note_events, ...event }: EventRow): StoredEvent => ({
  ...event,
  organizer: organizer_name?.trim() || organizer_email || creator_email,
  account: google_accounts,
  notes: note_events.map((link) => link.notes).filter(isPresent),
})

const toNote = ({ note_events, ...note }: NoteRow): StoredNote => ({
  ...note,
  events: note_events.map((link) => link.calendar_events).filter(isPresent),
})

export function createAssistantStore(client: UserClient): AssistantStore {
  return {
    async preferences() {
      const { data, error } = await client.from('settings').select('preferences').maybeSingle()
      ensure(error)

      return (data?.preferences as Record<string, unknown> | null) ?? {}
    },

    async eventsBetween(from, to, includeCancelled = false) {
      const query = client.from('calendar_events').select(EVENT_COLUMNS)
      const { data, error } = await (includeCancelled ? query : query.neq('status', 'cancelled'))
        .lt('start_at', to.toISOString())
        .gt('end_at', from.toISOString())
        .order('start_at')
        .limit(MAX_EVENT_ROWS)
      ensure(error)

      return ((data ?? []) as unknown as EventRow[]).map(toEvent)
    },

    async searchEvents(term, { today, limit, includeCancelled }) {
      const matching = () => {
        const query = client.from('calendar_events').select(EVENT_COLUMNS).or(`title.ilike.%${term}%,location.ilike.%${term}%`)
        return includeCancelled ? query : query.neq('status', 'cancelled')
      }
      const [fromToday, beforeToday] = await Promise.all([
        matching().gt('end_at', today.toISOString()).order('start_at').limit(limit),
        matching().lte('end_at', today.toISOString()).order('start_at', { ascending: false }).limit(limit),
      ])
      ensure(fromToday.error)
      ensure(beforeToday.error)

      return {
        fromToday: ((fromToday.data ?? []) as unknown as EventRow[]).map(toEvent),
        beforeToday: ((beforeToday.data ?? []) as unknown as EventRow[]).map(toEvent),
      }
    },

    async searchNotes(term, limit) {
      const { data, error } = await client
        .from('notes')
        .select(NOTE_COLUMNS)
        .or(`title.ilike.%${term}%,content_text.ilike.%${term}%`)
        .order('updated_at', { ascending: false })
        .limit(limit)
      ensure(error)

      return ((data ?? []) as unknown as NoteRow[]).map(toNote)
    },

    async findNote(id) {
      const { data, error } = await client.from('notes').select(NOTE_COLUMNS).eq('id', id).maybeSingle()
      ensure(error)

      return data ? toNote(data as unknown as NoteRow) : null
    },

    async findEvent(id) {
      const { data, error } = await client.from('calendar_events').select(EVENT_COLUMNS).eq('id', id).maybeSingle()
      ensure(error)

      return data ? toEvent(data as unknown as EventRow) : null
    },

    async change(name, input) {
      const { data, error } = await client.rpc(name, input)
      ensureChanged(error)

      return data as ChangeResult
    },

    async restore(changeId) {
      const { data, error } = await client.rpc('restore_change', { entry_id: changeId })
      ensureChanged(error)

      return String(data)
    },
  }
}
