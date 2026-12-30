import { currentTime } from '@shared/api/demo'
import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import { mapCalendarEventRowToDisplay } from '../helpers'
import { canClash } from '../helpers/conflicts'
import { nextFreeTime } from '../helpers/free-time'
import type { CalendarEventDisplay } from '../types'

const MINUTE = 60_000

export interface EventOverlap {
  event: CalendarEventDisplay
  minutes: number
}

export type Planned = Pick<CalendarEventDisplay, 'meeting_key' | 'start_at' | 'end_at' | 'all_day' | 'cancelled' | 'declined'>

export const useOverlaps = () => {
  const supabase = useDb()

  const loadBusy = async (shown: Planned, from: string, to: string) => {
    const { data } = await supabase
      .from(API.TABLES.CALENDAR_EVENTS)
      .select('*')
      .lte('start_at', to)
      .gte('end_at', from)
      .order('start_at')

    return (data ?? []).map(mapCalendarEventRowToDisplay).filter((other) => other.meeting_key !== shown.meeting_key && canClash(other, currentTime()))
  }

  const loadFreeTime = async (shown: Planned, isIgnored: (event: CalendarEventDisplay) => boolean) => {
    const [start, end] = [new Date(shown.start_at), new Date(shown.end_at)]
    const midnight = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1)
    const busy = await loadBusy(shown, shown.start_at, midnight.toISOString())
    return nextFreeTime(busy.filter((event) => !isIgnored(event)), start, end)
  }

  const loadOverlaps = async (shown: Planned): Promise<EventOverlap[]> => {
    if (!canClash(shown, currentTime())) return []

    return (await loadBusy(shown, shown.start_at, shown.end_at)).flatMap((other) => {
      const shared = Math.min(Date.parse(other.end_at), Date.parse(shown.end_at)) - Math.max(Date.parse(other.start_at), Date.parse(shown.start_at))
      return shared > 0 ? [{ event: other, minutes: Math.round(shared / MINUTE) }] : []
    })
  }

  return { loadOverlaps, loadFreeTime }
}
