import { useDb } from '@shared/api/supabase'
import { startOf } from '@entities/calendar'
import type { Ref } from 'vue'
import type { Note } from '@shared/types/note'
import { API } from '@shared/constants/api'

export const useNotesItem = (note: Ref<Note>) => {
  const supabase = useDb()

  const linkedEvent = ref<{ title: string; start_at: string; all_day: boolean } | null>(null)
  const linkedEventCount = ref(0)

  const fetchLinkedEvent = async () => {
    const { data: links } = await supabase
      .from(API.TABLES.NOTE_EVENTS)
      .select('calendar_event_id')
      .eq('note_id', note.value.id)

    const eventIds = (links ?? []).map((link) => link.calendar_event_id)
    linkedEventCount.value = eventIds.length

    if (!eventIds.length) {
      linkedEvent.value = null
      return
    }

    const { data } = await supabase
      .from(API.TABLES.CALENDAR_EVENTS)
      .select('title, start_at, all_day')
      .in('id', eventIds)
      .order('start_at', { ascending: true })

    const first = data?.[0]
    linkedEvent.value = first ? { title: first.title ?? '(No title)', start_at: first.start_at, all_day: first.all_day } : null
  }

  watch(
    () => [note.value.id, note.value.updated_at],
    () => {
      fetchLinkedEvent()
    },
    { immediate: true }
  )

  const formattedEventDate = computed(() => {
    if (!linkedEvent.value?.start_at) return ''

    return startOf(linkedEvent.value).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      ...(linkedEvent.value.all_day ? {} : { hour: '2-digit', minute: '2-digit' }),
    })
  })

  const formattedNoteDate = computed(() => {
    if (!note.value.created_at) return ''

    return new Date(note.value.created_at).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  })

  const cardItemActions = [
    {
      value: 'view',
      label: 'View',
      icon: 'heroicons:eye',
    },
    {
      value: 'delete',
      label: 'Delete',
      icon: 'heroicons:trash',
    },
  ]

  return {
    linkedEvent,
    linkedEventCount,
    formattedEventDate,
    formattedNoteDate,
    cardItemActions,
  }
}
