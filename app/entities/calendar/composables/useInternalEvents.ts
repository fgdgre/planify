import { useDb } from '@shared/api/supabase'
import { useToast } from '@shared/lib/toast'
import { useUserStore } from '@entities/user'
import type { CalendarEvent } from '@shared/types/calendar-event'
import { API } from '@shared/constants/api'

export const useInternalEvents = () => {
  const supabase = useDb()
  const userStore = useUserStore()
  const { showErrorToast, showSuccessToast } = useToast()

  const getUserId = () => {
    const id = userStore.user?.id
    if (!id) throw new Error('No authenticated user')
    return id
  }

  const createEvent = async (payload: {
    title: string | null
    description: string | null
    location: string | null
    start_at: string
    end_at: string
    all_day: boolean
    priority?: string | null
  }) => {
    const userId = getUserId()

    const { data, error } = await supabase
      .from(API.TABLES.CALENDAR_EVENTS)
      .insert({
        user_id: userId,
        title: payload.title,
        description: payload.description,
        location: payload.location,
        start_at: payload.start_at,
        end_at: payload.end_at,
        all_day: payload.all_day,
        priority: payload.priority ?? null,
        is_internal: true,
      })
      .select()
      .single()

    if (error) {
      showErrorToast({ title: 'Error', description: error.message })
      return null
    }

    showSuccessToast({ title: 'Event created' })
    return data
  }

  const createSeries = async (payload: Omit<Parameters<typeof createEvent>[0], 'start_at' | 'end_at'> & { recurrence_rule: string }, dates: { start_at: string; end_at: string }[]) => {
    const { data, error } = await supabase.rpc(API.RPC.CREATE_EVENT_SERIES, { new_event: payload, dates })

    if (error) {
      showErrorToast({ title: 'Error', description: error.message })
      return null
    }

    showSuccessToast({ title: `${dates.length} events created` })
    return data
  }

  const deleteLaterDates = async (id: string) => {
    const { data, error } = await supabase.rpc(API.RPC.DELETE_EVENT_SERIES, { target_event_id: id })

    if (error || !data) {
      showErrorToast({ title: 'Error', description: error?.message ?? 'The events could not be deleted' })
      return false
    }

    showSuccessToast({ title: data === 1 ? 'Event deleted' : `${data} events deleted`, description: 'You can restore them from the Log for 30 days.' })
    return true
  }

  const updateEvent = async (id: string, payload: Partial<CalendarEvent>) => {
    const userId = getUserId()

    const { data, error } = await supabase
      .from(API.TABLES.CALENDAR_EVENTS)
      .update(payload)
      .eq('id', id)
      .eq('user_id', userId)
      .eq('is_internal', true)
      .select()
      .single()

    if (error) {
      showErrorToast({ title: 'Error', description: error.message })
      return null
    }

    showSuccessToast({ title: 'Event updated' })
    return data
  }

  const deleteEvent = async (id: string, options: { silent?: boolean } = {}) => {
    const userId = getUserId()

    const { error } = await supabase
      .from(API.TABLES.CALENDAR_EVENTS)
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .eq('is_internal', true)

    if (error) {
      showErrorToast({ title: 'Error', description: error.message })
      return false
    }

    if (!options.silent) showSuccessToast({ title: 'Event deleted' })
    return true
  }

  return {
    createEvent,
    createSeries,
    deleteLaterDates,
    updateEvent,
    deleteEvent,
  }
}
