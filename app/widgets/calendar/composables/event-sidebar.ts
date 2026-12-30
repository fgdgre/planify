import { useDb } from '@shared/api/supabase'
import { useStorage } from '@vueuse/core'
import { draftsKey } from '@shared/lib/drafts'
import { getSafeStorage } from '@shared/lib/safe-storage'
import { UNDO_NOTIFICATION_DURATION, useToast } from '@shared/lib/toast'
import { useDiscardQuestion, useUnsavedGuard, withoutAsking } from '@shared/lib/unsaved'
import { useUserStore } from '@entities/user'
import { useUnreadNotifications } from '@entities/notification'
import { useNotes } from '@features/notes'
import { type Note } from '@shared/types/note'
import {
  dayToDate,
  eventSidebarControls,
  firstDayOf,
  lastDayOf,
  mapCalendarEventRowToDisplay,
  registerControls,
  toAllDayPeriod,
  toLocalDay,
  useCalendar,
  useEventPriority,
  useInternalEvents,
} from '@entities/calendar'
import type { CalendarEventDisplay } from '@entities/calendar'
import type { EventPriority } from '@shared/lib/priority'
import { resolveAppPath } from '@shared/api/demo'
import { ROUTES } from '@shared/constants/routes'
import { API } from '@shared/constants/api'
import { NEW_NOTE } from '@shared/constants/note-panel'
import type { EventTemplate } from '@features/event-templates'
import { MAX_REPEAT_DATES, repeatDates } from '@shared/lib/recurrence'
import { defaultRepeatUntil, fillFromTemplate, isYearly, latestRepeatUntil, longestRepeatYears } from '../helpers/template'
import { eventFormErrors, moveEndWithStart } from '../helpers/event-form'
import { applyTime, dateToTimeStr, nextHalfHour } from '../helpers/event-time'
import { useSuggestedNoteTitle } from './note-title'

type EventSidebarMode = 'view' | 'edit' | 'create'

export interface EventSidebarFormData {
  title: string
  description: string
  location: string
  date: { start: Date | undefined; end: Date | undefined }
  all_day: boolean
  priority: EventPriority | ''
  repeat: string | null
  repeatUntil: string
  startTime: string
  endTime: string
  showNoteForm: boolean
  noteId: string
  noteTitle: string
  noteContent: string
}

interface EventSidebarDraft {
  title: string
  description: string
  location: string
  start_at: string
  end_at: string
  all_day: boolean
  priority: EventPriority | ''
  repeat: string | null
  repeatUntil: string
  startTime: string
  endTime: string
  showNoteForm: boolean
  noteId?: string
  noteTitle: string
  noteContent: string
}

interface UnsavedNote {
  id: string | null
  title: string
  content: string
  version: string
}

interface EventSidebarNoteDraft {
  title: string
  content: string
  version?: string
}

const isoToDate = (iso?: string): Date | undefined => {
  if (!iso) return undefined
  const date = new Date(iso.replace(/\[.*\]$/, ''))
  return isNaN(date.getTime()) ? undefined : date
}

const defaultFormData = (start?: Date, end?: Date, allDay = false): EventSidebarFormData => {
  const fallbackStart = start ?? nextHalfHour(new Date())
  const fallbackEnd = end ?? new Date(fallbackStart.getTime() + 60 * 60 * 1000)

  return {
    title: '',
    description: '',
    location: '',
    date: {
      start: fallbackStart,
      end: fallbackEnd,
    },
    all_day: allDay,
    priority: '',
    repeat: null,
    repeatUntil: defaultRepeatUntil(fallbackStart),
    startTime: dateToTimeStr(fallbackStart),
    endTime: dateToTimeStr(fallbackEnd),
    showNoteForm: false,
    noteId: '',
    noteTitle: '',
    noteContent: '',
  }
}

const serializeFormData = (data: EventSidebarFormData): EventSidebarDraft => ({
  title: data.title,
  description: data.description,
  location: data.location,
  start_at: data.date.start?.toISOString() ?? '',
  end_at: data.date.end?.toISOString() ?? '',
  all_day: data.all_day,
  priority: data.priority,
  repeat: data.repeat,
  repeatUntil: data.repeatUntil,
  startTime: data.startTime,
  endTime: data.endTime,
  showNoteForm: data.showNoteForm,
  noteId: data.noteId,
  noteTitle: data.noteTitle,
  noteContent: data.noteContent,
})

const draftToFormData = (draft: EventSidebarDraft): EventSidebarFormData => ({
  title: draft.title,
  description: draft.description,
  location: draft.location,
  date: {
    start: isoToDate(draft.start_at),
    end: isoToDate(draft.end_at),
  },
  all_day: draft.all_day,
  priority: draft.priority ?? '',
  repeat: draft.repeat ?? null,
  repeatUntil: draft.repeatUntil ?? defaultRepeatUntil(isoToDate(draft.start_at) ?? new Date()),
  startTime: draft.startTime,
  endTime: draft.endTime,
  showNoteForm: draft.showNoteForm,
  noteId: draft.noteId ?? '',
  noteTitle: draft.noteTitle,
  noteContent: draft.noteContent,
})

export const useEventSidebar = () => {
  const route = useRoute()
  const router = useRouter()
  const supabase = useDb()
  const { markEventAsRead } = useUnreadNotifications()
  const userStore = useUserStore()
  const { ask: askToDiscard } = useDiscardQuestion()
  const { createEvent, createSeries, updateEvent, deleteEvent, deleteLaterDates } = useInternalEvents()
  const { fetchEvents } = useCalendar()
  const { createNote, updateNote, deleteNote, fetchNoteById, fetchNoteEventIds, fetchNoteLinksForEvents, linkNoteToEvents, unlinkNoteFromEvents } = useNotes()

  const drafts = useStorage<Record<string, EventSidebarDraft>>(() => draftsKey('event-sidebar', userStore.user?.id), {}, getSafeStorage())
  const noteDrafts = useStorage<Record<string, EventSidebarNoteDraft>>(() => draftsKey('event-sidebar-note', userStore.user?.id), {}, getSafeStorage())

  const isOpen = ref(false)
  const loading = ref(false)
  const saving = ref(false)
  const deleting = ref(false)
  const activeMode = ref<EventSidebarMode | null>(null)
  const activeEventId = ref<string | null>(null)
  const activeNoteId = ref<string | null>(null)
  const selectedEvent = ref<CalendarEventDisplay | null>(null)
  const eventNotes = ref<Note[]>([])
  const formData = ref<EventSidebarFormData>(defaultFormData())
  const templateNoteTitle = ref('')
  const suggestedNoteTitle = useSuggestedNoteTitle(formData, templateNoteTitle)
  const errorMessages = ref<Record<string, string>>({})
  const noteTitleError = ref('')
  const noteVersion = ref('')
  const suppressDraftWrite = ref(false)
  const suppressNoteDraftWrite = ref(false)
  const closingFromRoute = ref(false)
  const pendingNotePanel = ref<Note | null>(null)
  const unsavedNote = ref<UnsavedNote | null>(null)
  const eventAtStart = ref('')
  const noteAtStart = ref({ title: '', content: '' })

  const queryValue = (key: string) => {
    const value = route.query[key]
    if (Array.isArray(value)) return value.find((item): item is string => typeof item === 'string')
    return typeof value === 'string' ? value : undefined
  }

  const routeMode = computed<EventSidebarMode | null>(() => {
    const eventId = queryValue('eventId')
    const action = queryValue('action')

    if (eventId) return action === 'edit' ? 'edit' : 'view'
    if (action === 'create' && route.path.includes('/calendar')) return 'create'

    return null
  })

  const isEditable = computed(() => activeMode.value === 'create' || activeMode.value === 'edit')

  const draftKey = computed(() => {
    if (activeMode.value === 'create') return 'create'
    if (activeMode.value === 'edit' && activeEventId.value) return `event:${activeEventId.value}`
    return ''
  })

  const sidebarTitle = computed(() => {
    if (activeMode.value === 'create') return 'New event'
    if (activeMode.value === 'edit') return 'Edit event'
    return 'Event'
  })

  const isNoteFilled = computed(() => formData.value.noteTitle.trim().length > 0)

  const hasNoteInput = computed(() =>
    !!activeNoteId.value || formData.value.noteTitle.trim().length > 0 || formData.value.noteContent.trim().length > 0
  )

  const isNotePanelOpen = computed(() => formData.value.showNoteForm)

  const showFooter = computed(() => isEditable.value || isNotePanelOpen.value)

  const eventPreviewTitle = computed(() => formData.value.title.trim() || selectedEvent.value?.title || 'this event')

  const submitLabel = computed(() => {
    if (activeMode.value === 'view' && isNotePanelOpen.value) {
      return 'Save note'
    }

    if (activeMode.value === 'create') {
      return isNotePanelOpen.value ? 'Create event and note' : 'Create event'
    }

    return hasNoteInput.value ? 'Save event and note' : 'Save event'
  })

  const replaceQuery = async (updates: Record<string, string | null | undefined>) => {
    const query = { ...route.query }

    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '') {
        delete query[key]
        return
      }

      query[key] = value
    })

    await withoutAsking(() => router.replace({ query }))
  }

  const clearCurrentDraft = () => {
    if (!draftKey.value) return

    const next = { ...drafts.value }
    delete next[draftKey.value]
    drafts.value = next
  }

  const clearCurrentNoteDraft = () => {
    if (!activeNoteId.value) return

    const next = { ...noteDrafts.value }
    delete next[`note:${activeNoteId.value}`]
    noteDrafts.value = next
  }

  const setFormData = (value: EventSidebarFormData) => {
    suppressDraftWrite.value = true
    formData.value = value
    activeNoteId.value = value.noteId || null
    nextTick(() => {
      suppressDraftWrite.value = false
    })
  }

  const getCreatePrefill = () => {
    const start = isoToDate(queryValue('eventStart'))
    const end = isoToDate(queryValue('eventEnd'))
    const allDay = queryValue('eventAllDay') === 'true'
    return defaultFormData(start, end, allDay)
  }

  const getEventFormData = (event: CalendarEventDisplay): EventSidebarFormData => {
    const start = event.all_day ? dayToDate(firstDayOf(event)) : isoToDate(event.start_at)
    const end = event.all_day ? dayToDate(lastDayOf(event)) : isoToDate(event.end_at)

    return {
      title: event.title,
      description: event.description ?? '',
      location: event.location ?? '',
      date: { start, end },
      all_day: event.all_day,
      priority: event.priority ?? '',
      repeat: null,
      repeatUntil: defaultRepeatUntil(start ?? new Date()),
      startTime: start ? dateToTimeStr(start) : '09:00',
      endTime: end ? dateToTimeStr(end) : '10:00',
      showNoteForm: false,
      noteId: '',
      noteTitle: '',
      noteContent: '',
    }
  }

  const getInitialFormData = (event: CalendarEventDisplay | null, mode: EventSidebarMode) => {
    const key = mode === 'create' ? 'create' : event ? `event:${event.id}` : ''

    if (mode !== 'view' && key && drafts.value[key]) {
      return draftToFormData(drafts.value[key])
    }

    if (mode === 'create') return getCreatePrefill()
    if (event) return getEventFormData(event)

    return defaultFormData()
  }

  const fetchEventById = async (id: string) => {
    const { data } = await supabase
      .from(API.TABLES.CALENDAR_EVENTS)
      .select('*')
      .eq('id', id)
      .single()

    return data ? mapCalendarEventRowToDisplay(data) : null
  }

  const fetchEventNotes = async (eventId: string) => {
    const links = await fetchNoteLinksForEvents([eventId])
    const noteIds = (links ?? []).map((link) => link.note_id)

    if (!noteIds.length) {
      eventNotes.value = []
      return eventNotes.value
    }

    const { data } = await supabase
      .from(API.TABLES.NOTES)
      .select('*')
      .in('id', noteIds)
      .order('created_at', { ascending: false })

    eventNotes.value = data ?? []
    return eventNotes.value
  }

  const resetSidebarState = () => {
    activeMode.value = null
    activeEventId.value = null
    activeNoteId.value = null
    selectedEvent.value = null
    eventNotes.value = []
    errorMessages.value = {}
    noteTitleError.value = ''
    templateNoteTitle.value = ''
    setFormData(defaultFormData())
  }

  const eventPart = ({ title, description, location, date, all_day: allDay, priority, repeat, repeatUntil, startTime, endTime }: EventSidebarFormData) =>
    JSON.stringify([title.trim(), description, location, date.start?.toDateString(), date.end?.toDateString(), allDay, priority, repeat, repeat && repeatUntil, !allDay && [startTime, endTime]])

  const rememberNote = () => {
    noteAtStart.value = { title: formData.value.noteTitle, content: formData.value.noteContent }
  }

  const isNoteDirty = computed(() => {
    const { showNoteForm, noteTitle, noteContent } = formData.value
    if (!showNoteForm) return false

    const start = noteAtStart.value
    return noteContent !== start.content || (noteTitle !== start.title && noteTitle !== suggestedNoteTitle.value)
  })

  const isDirty = computed(() => (isEditable.value && eventPart(formData.value) !== eventAtStart.value) || (activeMode.value !== null && isNoteDirty.value))

  const moveTo = ({ start, end }: { start: Date; end: Date }) => {
    const wasUntouched = eventPart(formData.value) === eventAtStart.value
    formData.value = { ...formData.value, date: { start, end }, startTime: dateToTimeStr(start), endTime: dateToTimeStr(end) }
    if (wasUntouched && activeMode.value === 'create') eventAtStart.value = eventPart(formData.value)
  }

  const { mayLeave } = useUnsavedGuard({
    isDirty: () => Boolean(userStore.user) && isDirty.value,
    staysOpen: ({ path, query }) => path === route.path && query.eventId === route.query.eventId && (query.action ?? '') === (route.query.action ?? '') && !query.noteAction,
    onDiscard: () => {
      clearCurrentDraft()
      clearCurrentNoteDraft()
    },
  })

  const requestClose = async () => {
    if (await mayLeave()) await closeSidebar()
  }

  const closeSidebar = async () => {
    if (closingFromRoute.value) return

    closingFromRoute.value = true
    clearCurrentDraft()
    clearCurrentNoteDraft()
    await replaceQuery({
      eventId: null,
      eventNoteId: null,
      noteId: null,
      noteAction: null,
      action: routeMode.value === 'create' || routeMode.value === 'edit' ? null : queryValue('action'),
      eventStart: null,
      eventEnd: null,
      eventAllDay: null,
    })
    resetSidebarState()
    isOpen.value = false
    closingFromRoute.value = false
  }

  const openEdit = async () => {
    if (!selectedEvent.value || selectedEvent.value.source !== 'internal') return

    await replaceQuery({
      eventId: selectedEvent.value.id,
      action: 'edit',
      eventStart: null,
      eventEnd: null,
      eventAllDay: null,
    })
  }

  const duplicateEvent = async () => {
    if (!selectedEvent.value) return

    drafts.value = { ...drafts.value, create: serializeFormData(getEventFormData(selectedEvent.value)) }
    await router.push({ path: resolveAppPath(ROUTES.CALENDAR), query: { action: 'create' } })
  }

  const { setPriority } = useEventPriority()

  const takePriority = async (priority: EventPriority | undefined) => {
    if (selectedEvent.value) selectedEvent.value.priority = priority
    await fetchEvents()
  }

  const changePriority = async (priority: EventPriority | null, wholeSeries: boolean) => {
    const event = selectedEvent.value
    if (!event || !(await setPriority(event.id, priority, wholeSeries))) return

    await takePriority(priority ?? undefined)
  }

  const setRepeat = (rule: string | null) => {
    if (isYearly(rule) !== isYearly(formData.value.repeat)) formData.value.repeatUntil = defaultRepeatUntil(formData.value.date.start ?? new Date(), rule)
    formData.value.repeat = rule
  }

  const lastDayError = (start: Date) => {
    const { repeat, repeatUntil } = formData.value
    if (!repeatUntil) return 'Choose the last day.'
    if (repeatUntil <= latestRepeatUntil(start, repeat)) return ''

    const years = longestRepeatYears(repeat)
    return `Choose a last day within ${years} ${years === 1 ? 'year' : 'years'}.`
  }

  const applyTemplate = async (template: EventTemplate) => {
    const keepsTime = Boolean(queryValue('eventStart')) && queryValue('eventAllDay') !== 'true'
    activeNoteId.value = null
    templateNoteTitle.value = template.note_title ?? ''
    formData.value = {
      ...formData.value,
      ...fillFromTemplate(template, formData.value, keepsTime),
      showNoteForm: false,
      noteId: '',
      noteTitle: '',
      noteContent: '',
    }
    errorMessages.value = {}
    eventAtStart.value = eventPart(formData.value)

    if (template.note_id) {
      const note = await fetchNoteById(template.note_id)
      if (note) applyNoteToPanel(note as Note)
      return
    }

    if (template.note_title || template.note_content) {
      formData.value.showNoteForm = true
      formData.value.noteTitle = suggestedNoteTitle.value
      formData.value.noteContent = template.note_content ?? ''
      rememberNote()
    }
  }

  const showEvent = async (eventId: string) => {
    if (await mayLeave()) await replaceQuery({ eventId, eventNoteId: null })
  }

  const applyNoteToPanel = (note: Note) => {
    suppressNoteDraftWrite.value = true
    const draft = noteDrafts.value[`note:${note.id}`]
    noteAtStart.value = { title: note.title, content: note.content }

    activeNoteId.value = note.id
    formData.value.showNoteForm = true
    formData.value.noteId = note.id
    formData.value.noteTitle = draft?.title ?? note.title
    formData.value.noteContent = draft?.content ?? note.content
    noteVersion.value = draft?.version ?? note.updated_at
    noteTitleError.value = ''

    nextTick(() => {
      suppressNoteDraftWrite.value = false
    })
  }

  const openNote = async (note: Note) => {
    applyNoteToPanel(note)
    await replaceQuery({
      eventNoteId: note.id,
      noteId: null,
      noteAction: null,
    })
  }

  const openNotePanel = async () => {
    activeNoteId.value = null
    formData.value.showNoteForm = true
    formData.value.noteId = ''
    formData.value.noteTitle = suggestedNoteTitle.value
    formData.value.noteContent = ''
    rememberNote()
    noteTitleError.value = ''
    await replaceQuery({ eventNoteId: null })
  }

  const closeNotePanel = async () => {
    activeNoteId.value = null
    formData.value.showNoteForm = false
    formData.value.noteId = ''
    formData.value.noteTitle = ''
    formData.value.noteContent = ''
    noteTitleError.value = ''
    await replaceQuery({ eventNoteId: null })
  }

  const closeNote = async () => {
    if (isNoteDirty.value && !(await askToDiscard())) return
    await discardNoteDraft()
  }

  const discardNoteDraft = async () => {
    clearCurrentNoteDraft()
    await closeNotePanel()
  }

  const unsavedNoteEdits = (noteId: string) => {
    const saved = eventNotes.value.find((note) => note.id === noteId)
    const title = formData.value.noteTitle.trim()

    if (!title || (saved && saved.title === title && saved.content === formData.value.noteContent)) return {}

    return { title, content: formData.value.noteContent }
  }

  const saveUnsavedNoteEdits = async (noteId: string) => {
    const edits = unsavedNoteEdits(noteId)

    if (!Object.keys(edits).length) return true

    saving.value = true
    const updated = await updateNote(noteId, { ...edits, updated_at: new Date().toISOString() }, { silent: true, basedOn: noteVersion.value })
    saving.value = false

    return Boolean(updated)
  }

  const relinkNote = async (noteId: string, eventId: string) => {
    if (!(await linkNoteToEvents(noteId, [eventId]))) return

    await replaceQuery({ noteId: null, noteAction: null, eventId, eventNoteId: noteId })
  }

  const unlinkNoteFromEvent = async () => {
    if (!activeNoteId.value || !selectedEvent.value) return

    const noteId = activeNoteId.value
    const event = { id: selectedEvent.value.id, title: selectedEvent.value.title }

    if (!(await saveUnsavedNoteEdits(noteId))) return

    saving.value = true
    const unlinked = await unlinkNoteFromEvents(noteId, [event.id])
    const remaining = unlinked ? await fetchNoteEventIds(noteId) : null
    saving.value = false

    if (!unlinked) return

    clearCurrentNoteDraft()
    await closeSidebar()
    await replaceQuery({ noteId, noteAction: null })

    const otherEvents = remaining?.length ?? 0

    useToast().showSuccessToast({
      title: 'Note unlinked',
      description: otherEvents
        ? `Removed from "${event.title}". It is still linked to ${otherEvents} other ${otherEvents === 1 ? 'event' : 'events'}.`
        : `Removed from "${event.title}". It stays in your notes as a standalone note.`,
      duration: UNDO_NOTIFICATION_DURATION,
      actions: [{ label: 'Undo', onClick: () => relinkNote(noteId, event.id) }],
    })
  }

  const openNoteEventPicker = async (pickEvent: string) => {
    if (!activeNoteId.value || !selectedEvent.value) return

    const noteId = activeNoteId.value

    if (!(await saveUnsavedNoteEdits(noteId))) return

    clearCurrentNoteDraft()
    await closeSidebar()
    await replaceQuery({ noteId, noteAction: 'edit', pickEvent })
  }

  const moveNoteToAnotherEvent = () => openNoteEventPicker(selectedEvent.value?.id ?? '')

  const linkNoteToAnotherEvent = () => openNoteEventPicker('add')

  const deleteLinkedNote = async () => {
    if (!activeNoteId.value || !selectedEvent.value) return

    deleting.value = true
    const success = await deleteNote(activeNoteId.value)
    deleting.value = false

    if (!success) return

    clearCurrentNoteDraft()
    await fetchEventNotes(selectedEvent.value.id)
    await closeNotePanel()
  }

  const dismissing = ref(false)

  const dismissCancelled = async () => {
    if (!selectedEvent.value?.cancelled) return

    dismissing.value = true
    const { data, error } = await supabase.rpc('dismiss_cancelled_event', { target_event_id: selectedEvent.value.id })
    dismissing.value = false

    if (error || data !== true) {
      useToast().showErrorToast({ title: 'Error', description: error?.message ?? 'The event could not be removed' })
      return
    }

    await fetchEvents()
    await closeSidebar()
  }

  const deleteLater = async () => {
    if (!selectedEvent.value) return

    deleting.value = true
    const success = await deleteLaterDates(selectedEvent.value.id)
    deleting.value = false

    if (success) {
      await fetchEvents()
      await closeSidebar()
    }
  }

  const handleDelete = async () => {
    if (!selectedEvent.value) return

    deleting.value = true
    const success = await deleteEvent(selectedEvent.value.id)
    deleting.value = false

    if (success) {
      await fetchEvents()
      await closeSidebar()
    }
  }

  const validateNotePanel = () => {
    if (!formData.value.showNoteForm) {
      noteTitleError.value = ''
      return true
    }

    if (!formData.value.noteTitle.trim()) {
      noteTitleError.value = 'Title is required'
      return false
    }

    noteTitleError.value = ''
    return true
  }

  const persistNoteForEvent = async (...eventIds: string[]) => {
    if (!formData.value.showNoteForm || !hasNoteInput.value) return null

    const title = formData.value.noteTitle.trim()
    const payload = {
      title,
      content: formData.value.noteContent,
      updated_at: new Date().toISOString(),
    }

    if (activeNoteId.value) {
      if (!(await linkNoteToEvents(activeNoteId.value, eventIds))) return null

      const updated = await updateNote(activeNoteId.value, payload, { basedOn: noteVersion.value })

      if (updated) {
        clearCurrentNoteDraft()
        formData.value.noteId = updated.id
        formData.value.noteTitle = updated.title
        formData.value.noteContent = updated.content
        noteVersion.value = updated.updated_at
      }

      return updated
    }

    const created = await createNote({
      user_id: userStore.user!.id,
      title,
      content: formData.value.noteContent,
    }) as Note | undefined

    if (created) {
      activeNoteId.value = created.id
      formData.value.noteId = created.id
      formData.value.noteTitle = created.title
      formData.value.noteContent = created.content
      noteVersion.value = created.updated_at

      if (!(await linkNoteToEvents(created.id, eventIds))) return null
    }

    return created ?? null
  }

  const keepUnsavedNote = () => {
    if (!formData.value.showNoteForm || !hasNoteInput.value) return

    unsavedNote.value = {
      id: activeNoteId.value,
      title: formData.value.noteTitle,
      content: formData.value.noteContent,
      version: noteVersion.value,
    }
  }

  const reopenUnsavedNote = ({ id, title, content, version }: UnsavedNote) => {
    formData.value.showNoteForm = true
    formData.value.noteTitle = title
    formData.value.noteContent = content
    formData.value.noteId = id ?? ''
    activeNoteId.value = id
    noteVersion.value = version
  }

  const handleSubmit = async () => {
    if (activeMode.value === 'view') {
      if (!selectedEvent.value || !validateNotePanel()) return

      saving.value = true
      const savedNote = await persistNoteForEvent(selectedEvent.value.id)
      saving.value = false

      if (savedNote) {
        await fetchEventNotes(selectedEvent.value.id)
        clearCurrentNoteDraft()
        await closeNotePanel()
      }

      return
    }

    const title = formData.value.title.trim()

    const errors = eventFormErrors(formData.value)
    if (Object.keys(errors).length) {
      errorMessages.value = errors
      return
    }

    if (!validateNotePanel()) return

    const { all_day: allDay, repeat, repeatUntil, startTime, endTime } = formData.value
    const { start, end } = formData.value.date as { start: Date; end: Date }
    const first = allDay ? { start, end } : { start: applyTime(start, startTime), end: applyTime(end, endTime) }
    const isSeries = activeMode.value === 'create' && Boolean(repeat)
    const wrongLastDay = isSeries && lastDayError(start)
    if (wrongLastDay) {
      errorMessages.value = { repeat: wrongLastDay }
      return
    }

    const dates = isSeries ? repeatDates(first, repeat!, dayToDate(repeatUntil)) : [first]
    if (!dates.length || dates.length > MAX_REPEAT_DATES) {
      errorMessages.value = {
        repeat: dates.length ? `That is more than ${MAX_REPEAT_DATES} dates. Choose an earlier last day.` : 'There is no such day before the last day.',
      }
      return
    }

    errorMessages.value = {}
    saving.value = true

    const toPeriod = (date: { start: Date; end: Date }) =>
      allDay ? toAllDayPeriod(toLocalDay(date.start), toLocalDay(date.end)) : { start_at: date.start.toISOString(), end_at: date.end.toISOString() }

    const payload = {
      title: title || null,
      description: formData.value.description || null,
      location: formData.value.location || null,
      all_day: allDay,
      priority: formData.value.priority || null,
    }

    if (activeMode.value === 'create') {
      const ids = isSeries ? await createSeries({ ...payload, recurrence_rule: repeat! }, dates.map(toPeriod)) : null
      const created = isSeries ? (ids?.length ? { id: ids[0]! } : null) : await createEvent({ ...payload, ...toPeriod(first) }) as { id: string } | null
      let savedNote: Note | null = null

      if (created) {
        savedNote = await persistNoteForEvent(...(ids ?? [created.id]))
      }

      saving.value = false

      if (created) {
        clearCurrentDraft()
        if (savedNote) pendingNotePanel.value = savedNote
        else keepUnsavedNote()
        await fetchEvents()
        await replaceQuery({
          eventId: created.id,
          action: null,
          eventStart: null,
          eventEnd: null,
          eventAllDay: null,
          eventNoteId: savedNote?.id ?? null,
        })
      }

      return
    }

    if (!selectedEvent.value || selectedEvent.value.source !== 'internal') {
      saving.value = false
      return
    }

    const updated = await updateEvent(selectedEvent.value.id, { ...payload, ...toPeriod(first) }) as unknown
    let savedNote: Note | null = null

    if (updated) {
      savedNote = await persistNoteForEvent(selectedEvent.value.id)
    }

    saving.value = false

    if (updated) {
      clearCurrentDraft()
      if (savedNote) pendingNotePanel.value = savedNote
      else keepUnsavedNote()
      await fetchEvents()
      await replaceQuery({
        eventId: selectedEvent.value.id,
        action: null,
        eventStart: null,
        eventEnd: null,
        eventAllDay: null,
        eventNoteId: savedNote?.id ?? null,
      })
    }
  }

  watch(
    () => [routeMode.value, queryValue('eventId'), queryValue('eventStart'), queryValue('eventEnd'), queryValue('eventAllDay')] as const,
    async ([mode, eventId, eventStart, eventEnd, eventAllDay], prevValues) => {
      const [prevMode, prevEventId, prevEventStart, prevEventEnd, prevEventAllDay] = prevValues ?? []

      // When only secondary params changed (e.g. eventNoteId) and prevValues exists (not first run),
      // skip the full reset to prevent sidebar flicker.
      const coreParamsChanged = mode !== prevMode
        || eventId !== prevEventId
        || eventStart !== prevEventStart
        || eventEnd !== prevEventEnd
        || eventAllDay !== prevEventAllDay

      if (!coreParamsChanged && prevValues !== undefined) {
        if (mode === 'view') {
          const noteId = queryValue('eventNoteId')
          if (noteId) {
            const note = eventNotes.value.find((n) => n.id === noteId)
            if (note) applyNoteToPanel(note)
          } else if (activeNoteId.value) {
            formData.value.showNoteForm = false
            activeNoteId.value = null
          }
        }
        return
      }

      if (!mode) {
        isOpen.value = false
        resetSidebarState()
        return
      }

      isOpen.value = true
      activeMode.value = mode
      activeEventId.value = eventId ?? null
      activeNoteId.value = null
      selectedEvent.value = null
      eventNotes.value = []
      errorMessages.value = {}
      noteTitleError.value = ''

      if (mode === 'create') {
        setFormData(getInitialFormData(null, mode))
        eventAtStart.value = eventPart(getCreatePrefill())
        noteAtStart.value = { title: '', content: '' }
        const linkedNote = formData.value.noteId ? await fetchNoteById(formData.value.noteId) : null
        if (linkedNote && activeMode.value === 'create') applyNoteToPanel(linkedNote as Note)
        return
      }

      if (!eventId) return

      loading.value = true
      const event = await fetchEventById(eventId)
      loading.value = false

      if (!event) {
        await closeSidebar()
        return
      }

      selectedEvent.value = event
      void markEventAsRead(event.id)
      activeMode.value = mode === 'edit' && event.source !== 'internal' ? 'view' : mode
      setFormData(getInitialFormData(event, activeMode.value))
      eventAtStart.value = eventPart(getEventFormData(event))
      noteAtStart.value = { title: '', content: '' }

      // If submit just completed with a note, apply it synchronously before any
      // async fetch so Vue never flushes showNoteForm=false to the DOM.
      if (pendingNotePanel.value) {
        applyNoteToPanel(pendingNotePanel.value)
        pendingNotePanel.value = null
      }

      if (unsavedNote.value) {
        reopenUnsavedNote(unsavedNote.value)
        unsavedNote.value = null
      }

      const notes = await fetchEventNotes(event.id)
      if (queryValue('eventNoteId') === NEW_NOTE) {
        await openNotePanel()
        return
      }

      const selectedNoteId = queryValue('eventNoteId') || formData.value.noteId
      const selectedNote = selectedNoteId ? notes.find((note) => note.id === selectedNoteId) : null

      if (selectedNote) {
        applyNoteToPanel(selectedNote)
      } else if (queryValue('eventNoteId')) {
        await replaceQuery({ eventNoteId: null })
      }

      if (mode === 'edit' && event.source !== 'internal') {
        await replaceQuery({ action: null })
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
        [draftKey.value]: serializeFormData(value),
      }
    },
    { deep: true }
  )

  watch(
    () => [activeNoteId.value, formData.value.noteTitle, formData.value.noteContent, formData.value.showNoteForm] as const,
    ([noteId, noteTitle, noteContent, showNoteForm]) => {
      if (suppressNoteDraftWrite.value || !noteId || !showNoteForm) return

      noteDrafts.value = {
        ...noteDrafts.value,
        [`note:${noteId}`]: {
          title: noteTitle,
          content: noteContent,
          version: noteVersion.value,
        },
      }
    }
  )

  watch(() => formData.value.title, (title) => {
    if (errorMessages.value.title && title.trim()) {
      const { title: _, ...rest } = errorMessages.value
      errorMessages.value = rest
    }
  })

  watch(() => formData.value.date, (date) => {
    if (errorMessages.value.date && date.start && date.end) {
      const { date: _, ...rest } = errorMessages.value
      errorMessages.value = rest
    }
  }, { deep: true })

  watch(() => [formData.value.startTime, formData.value.endTime, formData.value.date.start, formData.value.date.end, formData.value.all_day], () => {
    if (!errorMessages.value.time) return

    const { time: _, ...rest } = errorMessages.value
    errorMessages.value = rest
  })

  let lastStartTime = ''

  watch(() => formData.value, (value) => {
    lastStartTime = value.startTime
  }, { immediate: true, flush: 'sync' })

  watch(() => formData.value.startTime, (startTime) => {
    if (!startTime || startTime === lastStartTime) return

    const moved = moveEndWithStart(formData.value, lastStartTime)
    lastStartTime = startTime
    if (!moved) return

    formData.value.endTime = moved.endTime
    formData.value.date = { ...formData.value.date, end: moved.end }
  })

  watch(() => formData.value.all_day, (allDay) => {
    if (allDay || formData.value.startTime !== formData.value.endTime) return

    lastStartTime = '09:00'
    formData.value.startTime = '09:00'
    formData.value.endTime = '10:00'
  })

  watch(() => [formData.value.repeat, formData.value.repeatUntil, formData.value.date.start], () => {
    if (!errorMessages.value.repeat) return

    const { repeat: _, ...rest } = errorMessages.value
    errorMessages.value = rest
  })

  watch(() => formData.value.noteTitle, (noteTitle) => {
    if (noteTitleError.value && noteTitle.trim()) {
      noteTitleError.value = ''
    }
  })

  watch(isOpen, (open) => {
    if (!open && activeMode.value) {
      closeSidebar()
    }
  })

  registerControls(eventSidebarControls, {
    get mode() { return activeMode.value },
    get selectedEvent() { return selectedEvent.value },
    get eventNotes() { return eventNotes.value },
    get isNoteOpen() { return formData.value.showNoteForm },
    setNoteContent: (content: string) => { formData.value.noteContent = content },
    submit: handleSubmit,
    deleteNote: (id: string) => deleteNote(id, { silent: true }),
  })

  return {
    activeMode,
    applyTemplate,
    changePriority,
    takePriority,
    deleteLater,
    closeNote,
    closeSidebar,
    requestClose,
    deleteLinkedNote,
    deleting,
    dismissing,
    dismissCancelled,
    discardNoteDraft,
    duplicateEvent,
    errorMessages,
    eventNotes,
    eventPreviewTitle,
    formData,
    handleDelete,
    handleSubmit,
    hasNoteInput,
    isEditable,
    isNoteFilled,
    isNotePanelOpen,
    isOpen,
    loading,
    moveTo,
    noteTitleError,
    openEdit,
    openNote,
    openNotePanel,
    saving,
    selectedEvent,
    setRepeat,
    showEvent,
    showFooter,
    sidebarTitle,
    submitLabel,
    moveNoteToAnotherEvent,
    linkNoteToAnotherEvent,
    unlinkNoteFromEvent,
  }
}
