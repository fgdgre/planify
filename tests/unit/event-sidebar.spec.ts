import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, onScopeDispose, reactive, ref, watch } from 'vue'

const route = reactive({ path: '/app/calendar/', query: {} as Record<string, string> })
const router = { beforeEach: () => () => {}, replace: vi.fn(async ({ query }: { query: Record<string, string> }) => { route.query = query }) }
Object.entries({ computed, nextTick, onScopeDispose, ref, watch, useRoute: () => route, useRouter: () => router }).forEach(([name, value]) => vi.stubGlobal(name, value))

const createEvent = vi.fn()
const setPriority = vi.fn()
const createSeries = vi.fn()
const deleteLaterDates = vi.fn()
const fetchNoteById = vi.fn()
const createNote = vi.fn()
const linkNoteToEvents = vi.fn()
const savedEvent = {
  id: 'e1', title: 'Call', start_at: '2026-12-22T09:00:00.000Z', end_at: '2026-12-22T10:00:00.000Z', all_day: false, is_internal: true, user_id: 'u1', status: 'confirmed',
}

vi.mock('@vueuse/core', () => ({ useStorage: (_key: string, value: unknown) => ref(value) }))
vi.mock('@shared/lib/safe-storage', () => ({ getSafeStorage: () => undefined }))
vi.mock('@shared/lib/toast', () => ({ UNDO_NOTIFICATION_DURATION: 1, useToast: () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }) }))
vi.mock('@shared/api/supabase', () => ({
  useDb: () => ({ from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: savedEvent }) }), in: () => ({ order: async () => ({ data: [] }) }) }) }) }),
}))
vi.mock('@entities/user', () => ({ useUserStore: () => ({ user: { id: 'u1' } }) }))
vi.mock('@entities/notification', () => ({ useUnreadNotifications: () => ({ markEventAsRead: vi.fn() }) }))
vi.mock('@features/notes', () => ({
  useNotes: () => ({ fetchNoteById, createNote, linkNoteToEvents, updateNote: vi.fn(), deleteNote: vi.fn(), fetchNoteEventIds: vi.fn(), fetchNoteLinksForEvents: async () => [], unlinkNoteFromEvents: vi.fn() }),
}))
vi.mock('@entities/calendar', async () => ({
  ...(await vi.importActual<object>('../../app/entities/calendar/helpers/event-days')),
  mapCalendarEventRowToDisplay: (row: typeof savedEvent) => ({ ...row, source: 'internal' }),
  eventSidebarControls: {},
  registerControls: vi.fn(),
  useEventPriority: () => ({ setPriority }),
  useCalendar: () => ({ fetchEvents: vi.fn() }),
  useInternalEvents: () => ({ createEvent, createSeries, deleteLaterDates, updateEvent: vi.fn(), deleteEvent: vi.fn() }),
}))

const { useEventSidebar } = await import('../../app/widgets/calendar/composables/event-sidebar')

const { useDiscardQuestion } = await import('@shared/lib/unsaved')

const settle = async () => {
  for (let turn = 0; turn < 10; turn += 1) await nextTick()
}

const openCreate = async () => {
  route.query = { action: 'create', eventStart: new Date(2026, 11, 22, 10).toISOString(), eventEnd: new Date(2026, 11, 22, 11).toISOString() }
  const sidebar = effectScope().run(() => useEventSidebar())!
  await settle()
  sidebar.formData.value.title = 'Call'
  await settle()
  return sidebar
}

describe('the event form', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    createEvent.mockResolvedValue({ id: 'e1' })
    linkNoteToEvents.mockResolvedValue(true)
  })

  it('moves the end along with the start', async () => {
    const { formData } = await openCreate()
    formData.value.startTime = '14:00'
    await settle()

    expect(formData.value.endTime).toBe('15:00')
  })

  it('does not save an event that ends before it starts', async () => {
    const { formData, errorMessages, handleSubmit } = await openCreate()
    formData.value.endTime = '09:00'
    await settle()
    await handleSubmit()

    expect(errorMessages.value).toEqual({ time: 'The end must be after the start' })
    expect(createEvent).not.toHaveBeenCalled()

    formData.value.endTime = '12:00'
    await settle()
    expect(errorMessages.value).toEqual({})
  })

  it('gives an all-day event a usable time when it gets one', async () => {
    const { formData } = await openCreate()
    formData.value.startTime = formData.value.endTime = '00:00'
    formData.value.all_day = true
    await settle()
    formData.value.all_day = false
    await settle()

    expect([formData.value.startTime, formData.value.endTime]).toEqual(['09:00', '10:00'])
  })

  it('keeps the text of a note that could not be saved with its new event', async () => {
    createNote.mockResolvedValue(undefined)
    const { activeMode, formData, handleSubmit, isNotePanelOpen, openNotePanel } = await openCreate()
    await openNotePanel()
    formData.value.noteTitle = 'Agenda'
    formData.value.noteContent = '<p>Long text</p>'
    await handleSubmit()
    await settle()

    expect(route.query.eventId).toBe('e1')
    expect(activeMode.value).toBe('view')
    expect(isNotePanelOpen.value).toBe(true)
    expect([formData.value.noteTitle, formData.value.noteContent]).toEqual(['Agenda', '<p>Long text</p>'])
  })

  it('does not create the note twice when only the link failed', async () => {
    createNote.mockResolvedValue({ id: 'n1', title: 'Agenda', content: '<p>x</p>', updated_at: 'v1' })
    linkNoteToEvents.mockResolvedValueOnce(false)
    const { formData, handleSubmit, openNotePanel } = await openCreate()
    await openNotePanel()
    formData.value.noteTitle = 'Agenda'
    formData.value.noteContent = '<p>x</p>'
    await handleSubmit()
    await settle()
    await handleSubmit()

    expect(createNote).toHaveBeenCalledTimes(1)
    expect(linkNoteToEvents).toHaveBeenLastCalledWith('n1', ['e1'])
  })

  it('opens an empty note when Home asks for one', async () => {
    route.query = { eventId: 'e1', eventNoteId: 'new' }
    const { formData, isNotePanelOpen } = effectScope().run(() => useEventSidebar())!
    await settle()

    expect(isNotePanelOpen.value).toBe(true)
    expect(formData.value.noteId).toBe('')
    expect(route.query).toEqual({ eventId: 'e1' })
  })

  it('saves the chosen priority, and none when the default should count', async () => {
    const { formData, handleSubmit } = await openCreate()
    formData.value.priority = 'high'
    await handleSubmit()
    expect(createEvent.mock.calls[0]![0]).toMatchObject({ priority: 'high' })

    const next = await openCreate()
    next.formData.value.priority = ''
    await next.handleSubmit()
    expect(createEvent.mock.calls.at(-1)![0]).toMatchObject({ priority: null })
  })

  it('changes the priority of an open event, and keeps the old one when saving failed', async () => {
    route.query = { eventId: 'e1' }
    const sidebar = effectScope().run(() => useEventSidebar())!
    await settle()

    setPriority.mockResolvedValueOnce(true)
    await sidebar.changePriority('high', true)
    expect(setPriority).toHaveBeenCalledWith('e1', 'high', true)
    expect(sidebar.selectedEvent.value!.priority).toBe('high')

    setPriority.mockResolvedValueOnce(false)
    await sidebar.changePriority('low', true)
    expect(sidebar.selectedEvent.value!.priority).toBe('high')
  })

  const TEMPLATE = {
    id: 't1', user_id: 'u1', name: 'Gym', title: 'Gym', description: null, location: 'Club', all_day: false, start_time: '18:00', duration_minutes: 90,
    recurrence_rule: null, priority: 'low', note_id: null, note_title: null, note_content: null, created_at: '', updated_at: '',
  }

  it('a template fills the form and keeps a time that was clicked in the calendar', async () => {
    const { applyTemplate, formData } = await openCreate()
    await applyTemplate(TEMPLATE)
    await settle()

    expect(formData.value).toMatchObject({ title: 'Gym', location: 'Club', priority: 'low', startTime: '10:00', endTime: '11:30', showNoteForm: false })
    expect(createEvent).not.toHaveBeenCalled()
  })

  it('without a clicked time the time of the template counts', async () => {
    route.query = { action: 'create' }
    const { applyTemplate, formData } = effectScope().run(() => useEventSidebar())!
    await settle()
    await applyTemplate(TEMPLATE)
    await settle()

    expect([formData.value.startTime, formData.value.endTime]).toEqual(['18:00', '19:30'])
  })

  it('a template starts a new note or opens the one it links', async () => {
    const { applyTemplate, formData, handleSubmit } = await openCreate()
    await applyTemplate({ ...TEMPLATE, note_content: '<p>Goal</p>' } as never)
    expect(formData.value).toMatchObject({ showNoteForm: true, noteTitle: 'Note Gym (Dec 22, 2026)', noteContent: '<p>Goal</p>', noteId: '' })

    fetchNoteById.mockResolvedValue({ id: 'n9', title: 'Plan', content: '<p>x</p>', updated_at: 'v1' })
    await applyTemplate({ ...TEMPLATE, note_id: 'n9' } as never)
    await settle()
    await handleSubmit()
    expect(formData.value.noteTitle).toBe('Plan')
    expect(linkNoteToEvents).toHaveBeenCalledWith('n9', ['e1'])
    expect(createNote).not.toHaveBeenCalled()
  })

  it('a repeating event is created for each date, with one note for all', async () => {
    createSeries.mockResolvedValue(['e1', 'e2', 'e3'])
    createNote.mockResolvedValue({ id: 'n1', title: 'Agenda', content: '', updated_at: 'v1' })
    const { formData, handleSubmit, openNotePanel } = await openCreate()
    formData.value.repeat = 'RRULE:FREQ=WEEKLY'
    formData.value.repeatUntil = '2027-01-05'
    await openNotePanel()
    formData.value.noteTitle = 'Agenda'
    await handleSubmit()

    const [event, dates] = createSeries.mock.calls[0]!
    expect(event).toMatchObject({ title: 'Call', recurrence_rule: 'RRULE:FREQ=WEEKLY' })
    expect(dates.map(({ start_at }: { start_at: string }) => new Date(start_at).getDate())).toEqual([22, 29, 5])
    expect(createEvent).not.toHaveBeenCalled()
    expect(linkNoteToEvents).toHaveBeenCalledWith('n1', ['e1', 'e2', 'e3'])
    expect(route.query.eventId).toBe('e1')
  })

  it('says when a repeating event has too many dates or none', async () => {
    const { errorMessages, formData, handleSubmit } = await openCreate()
    formData.value.repeat = 'RRULE:FREQ=DAILY'
    formData.value.repeatUntil = '2027-12-21'
    await settle()
    await handleSubmit()
    expect(errorMessages.value.repeat).toContain('more than 200 dates')

    formData.value.repeatUntil = '2026-12-01'
    await settle()
    expect(errorMessages.value.repeat).toBeUndefined()
    await handleSubmit()
    expect(errorMessages.value.repeat).toContain('no such day')
    expect(createSeries).not.toHaveBeenCalled()
  })

  it('deletes this and all later dates', async () => {
    deleteLaterDates.mockResolvedValue(true)
    route.query = { eventId: 'e1' }
    const { deleteLater, isOpen } = effectScope().run(() => useEventSidebar())!
    await settle()
    await deleteLater()

    expect(deleteLaterDates).toHaveBeenCalledWith('e1')
    expect(isOpen.value).toBe(false)
  })

  it('gives a yearly event some years, and others some months', async () => {
    const { formData, setRepeat } = await openCreate()
    setRepeat('RRULE:FREQ=YEARLY')
    expect(formData.value.repeatUntil).toBe('2031-12-22')

    formData.value.repeatUntil = '2030-12-22'
    setRepeat('RRULE:FREQ=YEARLY')
    expect(formData.value.repeatUntil).toBe('2030-12-22')

    setRepeat('RRULE:FREQ=MONTHLY')
    expect(formData.value.repeatUntil).toBe('2027-03-22')
  })

  it('refuses a last day that is missing or too far away', async () => {
    const { errorMessages, formData, handleSubmit, setRepeat } = await openCreate()
    setRepeat('RRULE:FREQ=MONTHLY')
    for (const [until, message] of [['', 'Choose the last day'], ['2028-03-01', 'within 1 year']] as const) {
      formData.value.repeatUntil = until
      await settle()
      await handleSubmit()
      expect(errorMessages.value.repeat).toContain(message)
    }
    expect(createSeries).not.toHaveBeenCalled()
  })

  it('asks before a filled form closes, and not when only a time was clicked', async () => {
    const { answer, isAsking } = useDiscardQuestion()
    route.query = { action: 'create', eventStart: new Date(2026, 11, 22, 10).toISOString(), eventEnd: new Date(2026, 11, 22, 11).toISOString() }
    const { formData, isOpen, requestClose } = effectScope().run(() => useEventSidebar())!
    await settle()
    formData.value.title = 'Call'
    await settle()

    const closing = requestClose()
    expect(isAsking.value).toBe(true)
    answer(false)
    await closing
    expect([isOpen.value, formData.value.title]).toEqual([true, 'Call'])

    formData.value.title = ''
    await requestClose()
    expect([isAsking.value, isOpen.value]).toEqual([false, false])
  })

  it('an untouched note closes at once, a written one asks', async () => {
    const { answer, isAsking } = useDiscardQuestion()
    const { closeNote, formData, isNotePanelOpen, openNotePanel } = await openCreate()
    await openNotePanel()
    await closeNote()
    expect(isNotePanelOpen.value).toBe(false)

    await openNotePanel()
    formData.value.noteContent = '<p>Agenda</p>'
    const closing = closeNote()
    expect(isAsking.value).toBe(true)
    answer(true)
    await closing
    expect([isNotePanelOpen.value, formData.value.noteContent]).toEqual([false, ''])
  })

  it('the note of a template carries the date of the event and follows it', async () => {
    const { applyTemplate, formData } = await openCreate()
    await applyTemplate({ ...TEMPLATE, note_title: 'Client call' } as never)
    expect(formData.value.noteTitle).toBe('Client call (Dec 22, 2026)')

    formData.value.date = { start: new Date(2027, 0, 5, 10), end: new Date(2027, 0, 5, 11) }
    await settle()
    expect(formData.value.noteTitle).toBe('Client call (Jan 5, 2027)')
  })
})
