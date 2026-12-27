import type { Database } from '@shared/api/supabase/types/database'

export type Note = Database['public']['Tables']['notes']['Row']

type FilteredNote = Database['public']['Functions']['filter_notes']['Returns'][number]
type EventField = Extract<keyof FilteredNote, `event_${string}`>

export type NoteCard = Omit<FilteredNote, EventField> & { [Field in Exclude<EventField, 'event_count'>]: FilteredNote[Field] | null } & Pick<FilteredNote, 'event_count'>
