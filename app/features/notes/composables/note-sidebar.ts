import { useDb } from '@shared/api/supabase'
import { clockOptions } from '@shared/lib/clock'
import { useStorage } from '@vueuse/core'
import { draftsKey } from '@shared/lib/drafts'
import { getSafeStorage } from '@shared/lib/safe-storage'
import { useUserStore } from '@entities/user'
import { mapCalendarEventRowToDisplay, startOf } from '@entities/calendar'
import type { CalendarEventDisplay } from '@entities/calendar'
import { notesForm } from './notes-form'
import { useNotes } from './notes'
import type { Note } from '@shared/types/note'
import { API } from '@shared/constants/api'
import { UNDO_NOTIFICATION_DURATION, useToast } from '@shared/lib/toast'

export type NoteSidebarMode = 'view' | 'edit' | 'create'

export interface NoteSidebarDraft {
  title: string
  content: string
  event_ids: string[]
}

const emptyDraft = (): NoteSidebarDraft => ({
  title: '',
  content: '',
  event_ids: [],
})

const normalizeDraft = (draft: Partial<NoteSidebarDraft> & { calendar_event_id?: string }): NoteSidebarDraft => ({
  title: draft.title ?? '',
  content: draft.content ?? '',
  event_ids: Array.isArray(draft.event_ids)
    ? [...draft.event_ids]
    : draft.calendar_event_id ? [draft.calendar_event_id] : [],
})

type StoredNoteDraft = NoteSidebarDraft & { version?: string }

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id))

export const useNoteSidebar = ({ inPage = false } = {}) => {
  const route = useRoute()
  const router = useRouter()
  const supabase = useDb()
  const userStore = useUserStore()
  const { fetchNoteById, createNote, updateNote, deleteNote, fetchNoteEventIds, linkNoteToEvents, setNoteEvents } = useNotes()

  const drafts = useStorage<Record<string, StoredNoteDraft>>(() => draftsKey('note-sidebar', userStore.user?.id), {}, getSafeStorage())

  const isOpen = ref(false)
  const loading = ref(false)
  const saving = ref(false)
  const activeMode = ref<NoteSidebarMode | null>(null)
  const activeNoteId = ref<string | null>(null)
  const activeNote = ref<Note | null>(null)
  const formData = ref<NoteSidebarDraft>(emptyDraft())
  const titleError = ref('')
  const noteVersion = ref('')
  const savedEventIds = ref<string[]>([])
  const knownEvents = ref<Record<string, CalendarEventDisplay>>({})
  const linkedEventLoading = ref(false)
  const eventPickerOpen = ref(false)
  const eventPickerReplaceId = ref('')
  const suppressDraftWrite = ref(false)
  const closingFromRoute = ref(false)

  const {
    selectedEventId,
    eventsForSelectedDate,
    eventsLoading,
    selectedDate,
    initEventLinking,
    onMonthChange,
  } = notesForm()

  const queryValue = (key: string) => {
    const value = route.query[key]
    if (Array.isArray(value)) return value.find((item): item is string => typeof item === 'string')
    return typeof value === 'string' ? value : undefined
  }

  const routeMode = computed<NoteSidebarMode | null>(() => {
    const noteId = queryValue('noteId')
    const noteAction = queryValue('noteAction')
    const action = queryValue('action')

    if (noteAction === 'create') return 'create'

    if (noteId) {
      return noteAction === 'edit' || (route.path.includes('/notes') && action === 'edit') ? 'edit' : 'view'
    }

    if (action === 'create' && route.path.includes('/notes')) return 'create'

    return null
  })

  const isEditable = computed(() => activeMode.value !== null)

  const isDirty = computed(() => {
    const { title, content, event_ids: eventIds } = formData.value
    if (!activeNote.value) return Boolean(title.trim() || content || eventIds.length)
    return title !== activeNote.value.title || content !== activeNote.value.content || !sameIds(eventIds, savedEventIds.value)
  })

  const draftKey = computed(() => {
    if (activeMode.value === 'create') return 'create'
    if (activeNoteId.value) return `note:${activeNoteId.value}`
    return ''
  })

  const sidebarTitle = computed(() => {
    if (activeMode.value === 'create') return 'Create note'
    if (activeMode.value === 'edit') return 'Edit note'
    return 'Note'
  })

  const lastActivityText = computed(() => {
    if (!activeNote.value) return ''

    const created = new Date(activeNote.value.created_at)
    const updated = new Date(activeNote.value.updated_at)
    const edited = Math.abs(updated.getTime() - created.getTime()) > 1000
    const date = edited ? updated : created

    return `${edited ? 'Edited' : 'Created'} at ${date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      ...clockOptions(),
    })}`
  })

  const linkedEvents = computed(() =>
    formData.value.event_ids
      .map((id) => knownEvents.value[id])
      .filter((event): event is CalendarEventDisplay => Boolean(event))
      .sort((a, b) => a.start_at.localeCompare(b.start_at))
  )

  const eventItems = computed(() =>
    eventsForSelectedDate.value.map((event) => ({
      label: event.title,
      value: event.id,
      icon: formData.value.event_ids.includes(event.id) ? 'lucide:check' : undefined,
    }))
  )

  const eventTitle = (id: string) => knownEvents.value[id]?.title ?? 'the event'

  const replaceQuery = async (updates: Record<string, string | null | undefined>) => {
    const query = { ...route.query }

    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '') {
        delete query[key]
        return
      }

      query[key] = value
    })

    await router.replace({ query })
  }

  const clearCurrentDraft = () => {
    if (!draftKey.value) return

    const next = { ...drafts.value }
    delete next[draftKey.value]
    drafts.value = next
  }

  const setFormData = (value: NoteSidebarDraft) => {
    suppressDraftWrite.value = true
    formData.value = normalizeDraft(value)
    selectedEventId.value = ''
    nextTick(() => {
      suppressDraftWrite.value = false
    })
  }

  const getInitialDraft = (note: Note | null, mode: NoteSidebarMode): NoteSidebarDraft => {
    const key = mode === 'create' ? 'create' : note ? `note:${note.id}` : ''

    if ((mode !== 'view' || inPage) && key && drafts.value[key]) {
      return normalizeDraft(drafts.value[key])
    }

    if (!note) return emptyDraft()

    return {
      title: note.title,
      content: note.content,
      event_ids: [...savedEventIds.value],
    }
  }

  const fetchEvents = async (eventIds: string[]) => {
    const missing = eventIds.filter((id) => !knownEvents.value[id])

    if (!missing.length) return

    linkedEventLoading.value = true

    try {
      const { data } = await supabase
        .from(API.TABLES.CALENDAR_EVENTS)
        .select('*')
        .in('id', missing)

      const next = { ...knownEvents.value }
      ;(data ?? []).forEach((row) => {
        next[row.id] = mapCalendarEventRowToDisplay(row)
      })
      knownEvents.value = next
    } finally {
      linkedEventLoading.value = false
    }
  }

  const resetSidebarState = () => {
    activeMode.value = null
    activeNoteId.value = null
    activeNote.value = null
    noteVersion.value = ''
    savedEventIds.value = []
    eventPickerOpen.value = false
    eventPickerReplaceId.value = ''
    titleError.value = ''
    setFormData(emptyDraft())
  }

  const closeSidebar = async () => {
    if (closingFromRoute.value) return

    closingFromRoute.value = true
    clearCurrentDraft()
    await replaceQuery({
      noteId: null,
      noteAction: null,
      pickEvent: null,
      action: routeMode.value === 'create' || queryValue('action') === 'edit' ? null : queryValue('action'),
    })
    resetSidebarState()
    isOpen.value = false
    closingFromRoute.value = false
  }

  const discardChanges = async () => {
    if (!activeNote.value) return closeSidebar()

    clearCurrentDraft()
    titleError.value = ''
    discardEventPicker()
    const stored = (await fetchNoteById(activeNote.value.id)) as Note | null
    if (stored) activeNote.value = stored
    noteVersion.value = activeNote.value.updated_at
    setFormData({ title: activeNote.value.title, content: activeNote.value.content, event_ids: [...savedEventIds.value] })
  }

  const removeNote = async () => {
    if (!activeNoteId.value || !(await deleteNote(activeNoteId.value))) return
    activeNote.value = null
    await closeSidebar()
  }

  const saveBeforeLeaving = async () => {
    const id = activeNoteId.value
    const title = formData.value.title.trim()
    if (!inPage || !id || !activeNote.value || !isDirty.value || !title) return

    const { content, event_ids: eventIds } = formData.value
    const previousIds = [...savedEventIds.value]
    const key = `note:${id}`
    const written = drafts.value[key]

    if (!sameIds(previousIds, eventIds) && !(await setNoteEvents(id, previousIds, [...eventIds]))) return
    const saved = await updateNote(id, { title, content, updated_at: new Date().toISOString() }, { silent: true, basedOn: noteVersion.value })
    if (!saved || drafts.value[key] !== written) return

    const { [key]: _, ...others } = drafts.value
    drafts.value = others
  }

  const openEventPicker = async (replaceId = '') => {
    eventPickerReplaceId.value = formData.value.event_ids.includes(replaceId) ? replaceId : ''
    eventPickerOpen.value = true

    const anchor = knownEvents.value[eventPickerReplaceId.value] ?? linkedEvents.value[0]
    const initialDate = anchor ? startOf(anchor) : new Date()

    selectedDate.value = initialDate
    selectedEventId.value = ''
    await initEventLinking(initialDate)
  }

  const discardEventPicker = () => {
    selectedEventId.value = ''
    eventPickerOpen.value = false
    eventPickerReplaceId.value = ''
  }

  const pickEvent = (event: CalendarEventDisplay) => {
    knownEvents.value = { ...knownEvents.value, [event.id]: event }

    const ids = formData.value.event_ids.filter((id) => id !== eventPickerReplaceId.value)
    formData.value.event_ids = ids.includes(event.id) ? ids : [...ids, event.id]

    discardEventPicker()
  }

  const removeLinkedEvent = (eventId: string) => {
    formData.value.event_ids = formData.value.event_ids.filter((id) => id !== eventId)
  }

  const openEventWithNote = (eventId: string, noteId: string) =>
    replaceQuery({ noteId: null, noteAction: null, pickEvent: null, eventId, eventNoteId: noteId })

  const announceLinkChange = (noteId: string, added: string[], removed: string[], remaining: number) => {
    const firstAdded = added[0]

    if (firstAdded) {
      useToast().showSuccessToast({
        title: removed.length ? 'Note moved' : 'Note linked',
        description: added.length === 1
          ? `Now linked to "${eventTitle(firstAdded)}".`
          : `Now linked to ${added.length} more events.`,
        duration: UNDO_NOTIFICATION_DURATION,
        actions: [{ label: 'Open event', onClick: () => openEventWithNote(firstAdded, noteId) }],
      })
      return
    }

    const firstRemoved = removed[0]

    if (!firstRemoved) return

    useToast().showSuccessToast({
      title: 'Note unlinked',
      description: remaining
        ? `Removed from ${removed.length === 1 ? `"${eventTitle(firstRemoved)}"` : `${removed.length} events`}.`
        : 'It stays in your notes as a standalone note.',
      duration: UNDO_NOTIFICATION_DURATION,
      actions: [{
        label: 'Undo',
        onClick: async () => {
          if (await linkNoteToEvents(noteId, removed)) await openEventWithNote(firstRemoved, noteId)
        },
      }],
    })
  }

  const handleSubmit = async () => {
    if (!isEditable.value) return

    const title = formData.value.title.trim()

    if (!title) {
      titleError.value = 'Title is required'
      return
    }

    titleError.value = ''
    saving.value = true

    if (activeMode.value === 'create') {
      const created = await createNote({
        user_id: userStore.user!.id,
        title,
        content: formData.value.content,
      }) as Note | undefined

      const linked = created ? await linkNoteToEvents(created.id, formData.value.event_ids) : false

      saving.value = false

      if (created && linked) {
        clearCurrentDraft()
        await replaceQuery({
          noteId: created.id,
          noteAction: null,
          action: null,
        })
      }

      return
    }

    if (!activeNoteId.value) {
      saving.value = false
      return
    }

    const noteId = activeNoteId.value
    const nextEventIds = [...formData.value.event_ids]
    const linkChanged = !sameIds(savedEventIds.value, nextEventIds)

    const changes = linkChanged ? await setNoteEvents(noteId, savedEventIds.value, nextEventIds) : { added: [], removed: [] }

    if (!changes) {
      saving.value = false
      return
    }

    savedEventIds.value = nextEventIds

    const updated = await updateNote(noteId, {
      title,
      content: formData.value.content,
      updated_at: new Date().toISOString(),
    }, { silent: linkChanged, basedOn: noteVersion.value })

    saving.value = false

    if (updated) {
      activeNote.value = updated
      noteVersion.value = updated.updated_at
      setFormData({ title: updated.title, content: updated.content, event_ids: nextEventIds })
      discardEventPicker()
      clearCurrentDraft()
      await replaceQuery({
        noteId,
        noteAction: null,
        pickEvent: null,
        action: null,
      })

      if (linkChanged) announceLinkChange(noteId, changes.added, changes.removed, nextEventIds.length)
    }
  }

  let latestRun = 0

  if (inPage) onBeforeUnmount(() => void saveBeforeLeaving())

  watch(
    () => [routeMode.value, queryValue('noteId')] as const,
    async ([mode, noteId]) => {
      const run = ++latestRun
      if (activeNoteId.value !== (noteId ?? null)) await saveBeforeLeaving()
      if (run !== latestRun) return

      if (!mode) {
        isOpen.value = false
        resetSidebarState()
        return
      }

      isOpen.value = true
      activeMode.value = mode
      activeNoteId.value = noteId ?? null
      activeNote.value = null
      eventPickerOpen.value = false
      titleError.value = ''

      if (mode === 'create') {
        savedEventIds.value = []
        setFormData(getInitialDraft(null, mode))
        await fetchEvents(formData.value.event_ids)
        return
      }

      if (!noteId) return

      loading.value = true
      const [note, eventIds] = await Promise.all([fetchNoteById(noteId), fetchNoteEventIds(noteId)])
      if (run !== latestRun) return
      loading.value = false

      if (!note) {
        await closeSidebar()
        return
      }

      activeNote.value = note
      savedEventIds.value = eventIds ?? []
      noteVersion.value = ((mode === 'edit' || inPage) && drafts.value[`note:${note.id}`]?.version) || note.updated_at
      setFormData(getInitialDraft(note, mode))
      await fetchEvents(formData.value.event_ids)

      const pick = queryValue('pickEvent')

      if (pick) {
        await replaceQuery({ pickEvent: null })
        await openEventPicker(pick === 'add' ? '' : pick)
      }
    },
    { immediate: true }
  )

  watch(
    formData,
    (value) => {
      if (suppressDraftWrite.value || !isEditable.value || !draftKey.value) return

      drafts.value = {
        ...drafts.value,
        [draftKey.value]: { ...value, version: noteVersion.value || undefined },
      }
    },
    { deep: true }
  )

  watch(selectedEventId, (eventId) => {
    if (!eventId || !eventPickerOpen.value) return

    const event = eventsForSelectedDate.value.find((candidate) => candidate.id === eventId)
    if (event) pickEvent(event)
  })

  watch(() => formData.value.title, (title) => {
    if (titleError.value && title.trim()) {
      titleError.value = ''
    }
  })

  watch(isOpen, (open) => {
    if (!open && activeMode.value) {
      closeSidebar()
    }
  })

  return {
    activeMode,
    closeSidebar,
    discardChanges,
    discardEventPicker,
    eventItems,
    eventPickerOpen,
    eventsForSelectedDate,
    eventsLoading,
    formData,
    handleSubmit,
    isDirty,
    isEditable,
    isOpen,
    lastActivityText,
    linkedEvents,
    linkedEventLoading,
    loading,
    onMonthChange,
    openEventPicker,
    removeLinkedEvent,
    removeNote,
    saving,
    selectedDate,
    selectedEventId,
    sidebarTitle,
    titleError,
  }
}
