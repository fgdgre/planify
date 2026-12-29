import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import { useToast } from '@shared/lib/toast'
import type { EventPriority } from '@shared/lib/priority'

export const useEventPriority = () => {
  const supabase = useDb()
  const { showErrorToast } = useToast()

  const setPriority = async (eventId: string, priority: EventPriority | null, wholeSeries: boolean) => {
    const { data, error } = await supabase.rpc(API.RPC.SET_EVENT_PRIORITY, {
      target_event_id: eventId,
      new_priority: priority as string,
      whole_series: wholeSeries,
    })

    if (error || !data) showErrorToast({ title: 'Error', description: error?.message ?? 'The priority could not be changed' })
    return !error && Boolean(data)
  }

  return { setPriority }
}
