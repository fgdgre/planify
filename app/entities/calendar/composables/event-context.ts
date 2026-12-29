import type { Ref } from 'vue'
import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import { useConflictsStore } from '../stores/conflicts'
import { useOverlaps, type EventOverlap } from './overlaps'
import type { CalendarEventDisplay, EventGuest } from '../types'

interface Move {
  from: string
  allDay: boolean
}

export const useEventContext = (event: Ref<CalendarEventDisplay | null | undefined>) => {
  const supabase = useDb()
  const conflicts = useConflictsStore()
  const { loadOverlaps } = useOverlaps()
  const guests = ref<EventGuest[]>([])
  const overlaps = ref<EventOverlap[]>([])
  const moved = ref<Move | null>(null)

  const loadGuests = async ({ id }: CalendarEventDisplay) => {
    const { data } = await supabase.from(API.TABLES.EVENT_GUESTS).select('*').eq('event_id', id).order('email')
    return data ?? []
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

  watch(() => conflicts.version, async () => {
    const shown = event.value
    const others = shown ? await loadOverlaps(shown) : []
    if (event.value === shown) overlaps.value = others
  })

  return { guests, overlaps, moved }
}
