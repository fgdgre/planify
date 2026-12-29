import { currentTime } from '@shared/api/demo'
import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import { mapCalendarEventRowToDisplay } from '../helpers'
import { canClash } from '../helpers/conflicts'
import type { CalendarEventDisplay } from '../types'

const MINUTE = 60_000

export interface EventOverlap {
  event: CalendarEventDisplay
  minutes: number
}

export type Planned = Pick<CalendarEventDisplay, 'meeting_key' | 'start_at' | 'end_at' | 'all_day' | 'cancelled' | 'declined'>

export const useOverlaps = () => {
  const supabase = useDb()

  const loadOverlaps = async (shown: Planned): Promise<EventOverlap[]> => {
    if (!canClash(shown, currentTime())) return []

    const { data } = await supabase
      .from(API.TABLES.CALENDAR_EVENTS)
      .select('*')
      .lte('start_at', shown.end_at)
      .gte('end_at', shown.start_at)
      .order('start_at')

    return (data ?? []).map(mapCalendarEventRowToDisplay).flatMap((other) => {
      if (other.meeting_key === shown.meeting_key || !canClash(other, currentTime())) return []

      const shared = Math.min(Date.parse(other.end_at), Date.parse(shown.end_at)) - Math.max(Date.parse(other.start_at), Date.parse(shown.start_at))
      return shared > 0 ? [{ event: other, minutes: Math.round(shared / MINUTE) }] : []
    })
  }

  return { loadOverlaps }
}
