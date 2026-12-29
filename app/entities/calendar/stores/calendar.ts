import type { CalendarEventDisplay, ViewDateRange, EventFormMode, EventFormData } from '../types'
import { PRESET_COLORS, INTERNAL_CALENDAR_COLOR } from '../constants/colors'

export const ACCOUNT_COLORS = PRESET_COLORS
export { INTERNAL_CALENDAR_COLOR }

export const useCalendarStore = defineStore('calendar', () => {
  // state
  const events = ref<CalendarEventDisplay[]>([])
  const viewRange = ref<ViewDateRange | null>(null)
  const selectedEvent = ref<CalendarEventDisplay | null>(null)
  const isEventModalOpen = ref(false)
  const newEventMove = ref<{ start: Date; end: Date } | null>(null)
  const newEvent = ref<{ title: string; start: Date; end: Date } | null>(null)

  // event form modal state
  const isEventFormModalOpen = ref(false)
  const eventFormMode = ref<EventFormMode>('create')
  const eventFormPrefill = ref<Partial<EventFormData> | null>(null)

  // actions
  const setEvents = (value: CalendarEventDisplay[]) => {
    events.value = value
  }
  const setViewRange = (range: ViewDateRange) => {
    viewRange.value = range
  }
  const setSelectedEvent = (event: CalendarEventDisplay | null) => {
    selectedEvent.value = event
  }
  const setNewEvent = (value: { title: string; start: Date; end: Date } | null) => {
    newEvent.value = value
  }
  const moveNewEvent = (period: { start: Date; end: Date }) => {
    newEventMove.value = period
  }
  const setEventModalOpen = (state: boolean) => {
    isEventModalOpen.value = state
  }

  const openCreateModal = (prefill?: Partial<EventFormData>) => {
    eventFormPrefill.value = prefill ?? null
    eventFormMode.value = 'create'
    isEventFormModalOpen.value = true
  }

  const openEditModal = (event: CalendarEventDisplay) => {
    selectedEvent.value = event
    eventFormMode.value = 'edit'
    isEventFormModalOpen.value = true
  }

  const closeFormModal = () => {
    isEventFormModalOpen.value = false
    eventFormPrefill.value = null
  }

  const reset = () => {
    events.value = []
    viewRange.value = null
    selectedEvent.value = null
    isEventModalOpen.value = false
    newEvent.value = null
    newEventMove.value = null
    closeFormModal()
  }

  return {
    events,
    viewRange,
    selectedEvent,
    isEventModalOpen,
    isEventFormModalOpen,
    eventFormMode,
    eventFormPrefill,
    setEvents,
    setViewRange,
    newEvent,
    setNewEvent,
    newEventMove,
    moveNewEvent,
    setSelectedEvent,
    setEventModalOpen,
    openCreateModal,
    openEditModal,
    closeFormModal,
    reset,
  }
})
