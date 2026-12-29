import type { CalendarEventDisplay, EventAnswer } from '../types'
import type { CalendarEventExternal } from '@schedule-x/calendar'
import type { Database } from '@shared/api/supabase/types/database'
import { conflictKeyOf } from '@shared/lib/conflict-key'
import { isPriority } from '@shared/lib/priority'
import { firstDayOf, lastDayOf } from './event-days'

type CalendarEventRow = Database['public']['Tables']['calendar_events']['Row']

const toZoned = (iso: string) => Temporal.Instant.from(iso).toZonedDateTimeISO(Temporal.Now.timeZoneId())

export const mapToScheduleXEvent = (event: CalendarEventDisplay, extraClasses: string[] = []): CalendarEventExternal => {
  const stateClasses = event.cancelled ? ['is-cancelled'] : event.declined ? ['is-declined'] : []
  const isReadOnly = event.source !== 'internal' || Boolean(event.cancelled)

  return {
    id: event.id,
    start: event.all_day ? Temporal.PlainDate.from(firstDayOf(event)) : toZoned(event.start_at),
    end: event.all_day ? Temporal.PlainDate.from(lastDayOf(event)) : toZoned(event.end_at),
    title: event.title,
    description: event.description,
    location: event.location && URL.canParse(event.location) ? undefined : event.location,
    calendarId: event.sourceAccountId,
    _options: {
      disableDND: isReadOnly,
      disableResize: isReadOnly,
      additionalClasses: [...extraClasses, ...stateClasses],
    },
  }
}

export const mapCalendarEventRowToDisplay = (event: CalendarEventRow): CalendarEventDisplay => ({
  id: event.id,
  meeting_key: conflictKeyOf(event),
  title: event.title ?? '(No title)',
  start_at: event.start_at,
  end_at: event.end_at,
  all_day: event.all_day,
  description: event.description ?? undefined,
  location: event.location ?? undefined,
  creator_email: event.creator_email ?? undefined,
  ical_uid: event.ical_uid ?? undefined,
  organizer_email: event.organizer_email ?? undefined,
  organizer_name: event.organizer_name ?? undefined,
  answer: (event.response_status as EventAnswer | null) ?? undefined,
  html_link: event.html_link ?? undefined,
  meeting_url: event.meeting_url ?? undefined,
  sourceAccountId: event.is_internal ? `internal_${event.user_id}` : event.google_account_id ?? undefined,
  source: event.is_internal ? 'internal' : 'google',
  cancelled: event.status === 'cancelled',
  declined: event.response_status === 'declined',
  priority: isPriority(event.priority) ? event.priority : undefined,
  repeats: Boolean(event.recurring_event_id),
  recurrence_rule: event.recurrence_rule ?? undefined,
})
