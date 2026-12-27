import type { MeetingLink } from './meeting-link'
import type { CalendarEventDisplay } from '../types'

export type MainAction = 'dismiss' | 'join' | 'edit' | 'note' | null

export const mainActionOf = (event: CalendarEventDisplay, meeting: MeetingLink | null, hasNotes: boolean): MainAction => {
  if (event.cancelled) return 'dismiss'
  if (meeting) return 'join'
  if (event.source === 'internal') return 'edit'
  return hasNotes ? null : 'note'
}
