import type { Ref } from 'vue'
import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import type { CalendarEventDisplay, EventGuest } from '../types'

const MINUTE = 60_000

export interface EventOverlap {
  id: string
  title: string
  minutes: number
}

interface Move {
  from: string
  allDay: boolean
}

export const useEventContext = (event: Ref<CalendarEventDisplay | null | undefined>) => {
  const supabase = useDb()
  const guests = ref<EventGuest[]>([])
  const overlaps = ref<EventOverlap[]>([])
  const moved = ref<Move | null>(null)

  const loadGuests = async ({ id }: CalendarEventDisplay) => {
    const { data } = await supabase.from(API.TABLES.EVENT_GUESTS).select('*').eq('event_id', id).order('email')
    return data ?? []
  }

  const loadOverlaps = async (shown: CalendarEventDisplay): Promise<EventOverlap[]> => {
    if (shown.all_day || shown.cancelled || shown.declined || Date.parse(shown.end_at) <= Date.now()) return []

    const { data } = await supabase
      .from(API.TABLES.CALENDAR_EVENTS)
      .select('*')
      .lte('start_at', shown.end_at)
      .gte('end_at', shown.start_at)
      .order('start_at')

    return (data ?? []).flatMap((other) => {
      const isSameMeeting = other.id === shown.id || (other.ical_uid && other.ical_uid === shown.ical_uid)
      if (isSameMeeting || other.all_day || other.status === 'cancelled' || other.response_status === 'declined') return []

      const shared = Math.min(Date.parse(other.end_at), Date.parse(shown.end_at)) - Math.max(Date.parse(other.start_at), Date.parse(shown.start_at))
      return shared > 0 ? [{ id: other.id, title: other.title?.trim() || '(No title)', minutes: Math.round(shared / MINUTE) }] : []
    })
  }

  const loadMove = async (shown: CalendarEventDisplay): Promise<Move | null> => {
    if (shown.cancelled) return null

    const { data } = await supabase
      .from(API.TABLES.NOTIFICATIONS)
      .select('*')
      .eq('calendar_event_id', shown.id)
      .eq('type', 'event_moved')
      .order('created_at', { ascending: false })
      .range(0, 0)

    const last = data?.[0]
    const isCurrent = last?.previous_start_at && last.event_start_at && Date.parse(last.event_start_at) === Date.parse(shown.start_at)
    return isCurrent ? { from: last.previous_start_at!, allDay: last.all_day } : null
  }

  watch(event, async (shown) => {
    guests.value = []
    overlaps.value = []
    moved.value = null
    if (!shown) return

    const [people, others, move] = await Promise.all([loadGuests(shown), loadOverlaps(shown), loadMove(shown)])
    if (event.value !== shown) return

    guests.value = people
    overlaps.value = others
    moved.value = move
  }, { immediate: true })

  return { guests, overlaps, moved }
}
