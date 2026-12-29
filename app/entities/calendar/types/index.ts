import type { Database } from '@shared/api/supabase/types/database'
import type { EventPriority } from '@shared/lib/priority'

export type EventGuest = Database['public']['Tables']['event_guests']['Row']

export type EventAnswer = 'needsAction' | 'accepted' | 'declined' | 'tentative'
export type EventKind = 'call' | 'repeats' | 'all_day' | 'cancelled'

export interface EventFilter {
  person?: string
  account?: string
  answer?: EventAnswer
  note?: 'with' | 'without'
  priority?: EventPriority
  kind?: EventKind
}

export type EventFilterOptions = {
  people: { email: string; name: string | null; total: number }[]
  accounts: Record<string, number>
  answers: Partial<Record<EventAnswer, number>>
  own: number
  priorities: Partial<Record<EventPriority, number>>
  with_note: number
  without_note: number
} & Record<EventKind, number>

export interface ViewDateRange {
  start: string // ISO string
  end: string   // ISO string
}

/**
 * Provider-agnostic calendar event used throughout the calendar entity.
 * Features (e.g. google-calendar) map their provider-specific types into this shape.
 */
export interface CalendarEventDisplay {
  id: string
  meeting_key: string
  title: string
  start_at: string
  end_at: string
  all_day: boolean
  description?: string
  location?: string
  creator_email?: string
  ical_uid?: string
  organizer_email?: string
  organizer_name?: string
  answer?: EventAnswer
  html_link?: string
  meeting_url?: string
  /** Identifier used to assign per-account colors in ScheduleX */
  sourceAccountId?: string
  /** Discriminator for event origin */
  source: 'internal' | 'google'
  cancelled?: boolean
  declined?: boolean
  priority?: EventPriority
  repeats?: boolean
  recurrence_rule?: string
}

export type EventFormMode = 'create' | 'edit'

export interface EventFormData {
  title: string
  description: string
  location: string
  date: { start: Date | undefined; end: Date | undefined }
  all_day: boolean
  note: {
    title: string
    content: string
  } | null
}
