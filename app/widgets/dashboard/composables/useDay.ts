import { useIntervalFn } from '@vueuse/core'
import { useDb } from '@shared/api/supabase'
import { currentTime, resolveAppPath } from '@shared/api/demo'
import { API } from '@shared/constants/api'
import { ROUTES } from '@shared/constants/routes'
import type { Note } from '@shared/types/note'
import {
  ACCOUNT_COLORS,
  INTERNAL_CALENDAR_COLOR,
  INTERNAL_SOURCE_ID,
  endOf,
  isEventVisible,
  mapCalendarEventRowToDisplay,
  planDay,
  startOf,
  toLocalDay,
  upNext,
  useCalendar,
  useCalendarFiltersStore,
  useCalendarStore,
  useConflicts,
  useEventLinks,
  weekOf,
  type FreeTime,
  type PlannedEvent,
} from '@entities/calendar'
import { useGoogleCalendarStore } from '@entities/google-account'
import { useUserStore } from '@entities/user'
import { useGoogleCalendar } from '@features/integrations/google-calendar'
import { useNotes } from '@features/notes'
import { useAccountNames, usePriorities, useSettings, useSettingsStore } from '@features/settings'
import { NEW_NOTE } from '@shared/constants/note-panel'
import { dayTitle, daySummary, nextLabel, planIn } from '../helpers/labels'

const REFRESH_MS = 20_000
const DAYS_AHEAD = 8

const startOfDay = (date: Date, shift = 0) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + shift)

export const useDay = () => {
  const googleCalendarStore = useGoogleCalendarStore()
  const { accounts, accountsLoaded, allEvents } = storeToRefs(googleCalendarStore)
  const { hiddenSources } = storeToRefs(useCalendarFiltersStore())
  const { preferences } = storeToRefs(useSettingsStore())
  const { user } = storeToRefs(useUserStore())
  const calendarStore = useCalendarStore()
  const { fetchConnectedAccounts } = useGoogleCalendar()
  const { loadEventsInRange } = useCalendar()
  const { getUserPreferences } = useSettings()
  const { fetchNoteLinksForEvents } = useNotes()
  const { nameOf } = useAccountNames()
  const { priorityOf: priorityOfEvent } = usePriorities()
  const { meetingLinkOf, originalLinkOf } = useEventLinks()
  const { kept, load: loadKept } = useConflicts()
  const supabase = useDb()
  const route = useRoute()
  const router = useRouter()

  const now = ref(currentTime())
  const notes = ref<Note[]>([])
  const links = ref<{ note_id: string; calendar_event_id: string }[]>([])

  const events = computed(() => allEvents.value.filter((event) => isEventVisible(event, hiddenSources.value)))
  const day = computed(() => planDay(events.value, now.value, kept.value))
  const next = computed(() => upNext(events.value, now.value))
  const week = computed(() => weekOf(events.value, now.value))

  const title = computed(() => dayTitle(now.value))
  const summary = computed(() => daySummary(day.value))
  const nextTime = computed(() => next.value && nextLabel(startOf(next.value.event), endOf(next.value.event), now.value))
  const hasNoAccounts = computed(() => accountsLoaded.value && accounts.value.length === 0)
  const hiddenAccounts = computed(() => accounts.value.filter(({ id }) => hiddenSources.value.includes(id)).length)

  const accountName = (id: string) => {
    if (id === INTERNAL_SOURCE_ID) return 'Own event'
    const account = accounts.value.find((candidate) => candidate.id === id)
    return account ? nameOf(account) || account.email : ''
  }

  const accountsOf = ({ accountIds }: PlannedEvent) => accountIds.map(accountName).filter(Boolean).join(', ')

  const colorOf = ({ accountIds }: PlannedEvent) => {
    const [id = INTERNAL_SOURCE_ID] = accountIds
    const saved = preferences.value?.eventsColors?.[id]?.lightColors.main
    if (saved || id === INTERNAL_SOURCE_ID) return saved ?? INTERNAL_CALENDAR_COLOR.lightColors.main

    const position = Math.max(0, accounts.value.findIndex((account) => account.id === id))
    return ACCOUNT_COLORS[position % ACCOUNT_COLORS.length]!.lightColors.main
  }

  const priorityOf = ({ event }: PlannedEvent) => priorityOfEvent(event)

  const notesOf = ({ eventIds }: PlannedEvent) =>
    notes.value.filter(({ id }) => links.value.some((link) => link.note_id === id && eventIds.includes(link.calendar_event_id)))

  const joinLinkOf = ({ event, isOver }: PlannedEvent) => (isOver ? null : meetingLinkOf(mapCalendarEventRowToDisplay(event))?.url ?? null)

  const answerLinkOf = ({ event, needsAnswer }: PlannedEvent) => (needsAnswer ? originalLinkOf(mapCalendarEventRowToDisplay(event)) : null)

  const disconnected = computed(() => accounts.value.filter((account) => account.reconnect_needed_at).map((account) => ({ id: account.id, email: account.email })))

  const needsYou = computed(
    () => disconnected.value.length + day.value.events.filter(({ needsAnswer, overlaps }) => needsAnswer || overlaps).length,
  )

  const eventIdsWithNotes = computed(() => [...new Set([...day.value.wholeDay, ...day.value.events, ...(next.value ? [next.value] : [])].flatMap(({ eventIds }) => eventIds))])

  const loadNotes = async () => {
    const userId = user.value?.id
    const eventIds = eventIdsWithNotes.value
    const found = userId && eventIds.length ? await fetchNoteLinksForEvents(eventIds) : []
    if (!found) return

    const noteIds = [...new Set(found.map((link) => link.note_id))]
    if (!noteIds.length) {
      notes.value = []
      links.value = []
      return
    }

    const { data, error } = await supabase
      .from(API.TABLES.NOTES)
      .select('*')
      .eq('user_id', userId!)
      .in('id', noteIds)
      .order('updated_at', { ascending: false })
    if (error) return

    links.value = found
    notes.value = data ?? []
  }

  const loadEvents = async () => {
    const monday = startOfDay(now.value, -((now.value.getDay() + 6) % 7))
    const range = { start: monday.toISOString(), end: startOfDay(now.value, DAYS_AHEAD).toISOString() }

    calendarStore.setViewRange(range)
    await loadEventsInRange(range)
  }

  const load = async () => {
    if (!user.value) return

    await Promise.all([loadKept(), fetchConnectedAccounts(), preferences.value ? null : getUserPreferences(user.value.id)])
    await loadEvents()
    await loadNotes()
  }

  const refreshClock = () => {
    const before = toLocalDay(now.value)
    now.value = currentTime()
    if (toLocalDay(now.value) !== before) void loadEvents()
  }

  useIntervalFn(refreshClock, REFRESH_MS)
  watch(() => googleCalendarStore.syncVersion, () => void loadEvents())
  watch(() => eventIdsWithNotes.value.join(), () => void loadNotes())
  watch(() => route.query.eventId, (open, before) => {
    if (before && !open) void loadNotes()
  })

  const openPanel = (eventId: string, eventNoteId?: string) =>
    router.replace({ query: { eventId, ...(eventNoteId && { eventNoteId }) } })

  const openEvent = ({ event }: PlannedEvent) => openPanel(event.id)

  const openNote = ({ event, eventIds }: PlannedEvent, note: Note) => {
    const link = links.value.find(({ note_id, calendar_event_id }) => note_id === note.id && eventIds.includes(calendar_event_id))
    return openPanel(link?.calendar_event_id ?? event.id, note.id)
  }

  const addNoteTo = ({ event }: PlannedEvent) => openPanel(event.id, NEW_NOTE)

  const openDay = (date: Date) => router.push({ path: resolveAppPath(ROUTES.CALENDAR), query: { date: toLocalDay(date) } })

  const planFreeTime = (free: FreeTime) => {
    const { start, end } = planIn(free)
    return router.push({ path: resolveAppPath(ROUTES.CALENDAR), query: { action: 'create', eventStart: start.toISOString(), eventEnd: end.toISOString() } })
  }

  const openCalendar = () => router.push(resolveAppPath(ROUTES.CALENDAR))

  const createNote = () => router.push({ path: resolveAppPath(ROUTES.NOTES), query: { noteAction: 'create' } })

  return {
    now,
    day,
    next,
    week,
    title,
    summary,
    nextTime,
    hasNoAccounts,
    hiddenAccounts,
    disconnected,
    needsYou,
    accountsOf,
    colorOf,
    priorityOf,
    notesOf,
    joinLinkOf,
    answerLinkOf,
    load,
    openEvent,
    openNote,
    addNoteTo,
    openDay,
    openCalendar,
    planFreeTime,
    createNote,
  }
}
