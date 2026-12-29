import { storeToRefs } from 'pinia'
import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import { pairKeyOf } from '@shared/lib/conflict-key'
import { useToast } from '@shared/lib/toast'
import type { EventPriority } from '@shared/lib/priority'
import { useConflictsStore } from '../stores/conflicts'
import type { CalendarEventDisplay } from '../types'
import { useEventPriority } from './event-priority'

export const useConflicts = () => {
  const supabase = useDb()
  const store = useConflictsStore()
  const { kept } = storeToRefs(store)
  const { showErrorToast } = useToast()
  const { setPriority } = useEventPriority()

  const pairOf = (one: CalendarEventDisplay, two: CalendarEventDisplay) => pairKeyOf(one.meeting_key, two.meeting_key)

  const isKept = (one: CalendarEventDisplay, two: CalendarEventDisplay) => kept.value.has(pairOf(one, two))

  const load = async () => {
    const { data } = await supabase.from(API.TABLES.EVENT_CONFLICTS).select('first_key, second_key').not('kept_at', 'is', null)
    if (data) store.setKept(data.map(({ first_key: first, second_key: second }) => pairKeyOf(first, second)))
  }

  const loadOnce = async () => {
    if (!store.isLoaded) await load()
  }

  const keepBoth = async (one: CalendarEventDisplay, two: CalendarEventDisplay, keep: boolean) => {
    const { data, error } = await supabase.rpc(API.RPC.KEEP_BOTH_EVENTS, { first_event_id: one.id, second_event_id: two.id, keep })
    if (error || !data) {
      showErrorToast({ title: 'Error', description: error?.message ?? 'The choice could not be saved' })
      return false
    }

    const pair = pairOf(one, two)
    store.setKept(keep ? [...kept.value, pair] : [...kept.value].filter((other) => other !== pair))
    return true
  }

  const prefer = async (chosen: CalendarEventDisplay, other: CalendarEventDisplay, otherPriority: EventPriority) => {
    const isRaised = await setPriority(chosen.id, 'high', false)
    if (isRaised && otherPriority === 'high') await setPriority(other.id, 'normal', false)
    store.changed()
    return isRaised
  }

  return { kept, isKept, load, loadOnce, keepBoth, prefer }
}
