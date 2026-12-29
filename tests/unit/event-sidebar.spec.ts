import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, reactive, ref, watch } from 'vue'

const route = reactive({ path: '/app/calendar/', query: {} as Record<string, string> })
const router = { replace: vi.fn(async ({ query }: { query: Record<string, string> }) => { route.query = query }) }
Object.entries({ computed, nextTick, ref, watch, useRoute: () => route, useRouter: () => router }).forEach(([name, value]) => vi.stubGlobal(name, value))

const createEvent = vi.fn()
const setPriority = vi.fn()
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
  useNotes: () => ({ createNote, linkNoteToEvents, updateNote: vi.fn(), deleteNote: vi.fn(), fetchNoteEventIds: vi.fn(), fetchNoteLinksForEvents: async () => [], unlinkNoteFromEvents: vi.fn() }),
}))
vi.mock('@entities/calendar', async () => ({
  ...(await vi.importActual<object>('../../app/entities/calendar/helpers/event-days')),
  mapCalendarEventRowToDisplay: (row: typeof savedEvent) => ({ ...row, source: 'internal' }),
  eventSidebarControls: {},
  registerControls: vi.fn(),
  useEventPriority: () => ({ setPriority }),
  useCalendar: () => ({ fetchEvents: vi.fn() }),
  useInternalEvents: () => ({ createEvent, updateEvent: vi.fn(), deleteEvent: vi.fn() }),
}))

const { useEventSidebar } = await import('../../app/widgets/calendar/composables/event-sidebar')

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
})
