import { computed, nextTick, watch, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import {
  createCalendar,
  createViewDay,
  createViewList,
  createViewMonthAgenda,
  createViewMonthGrid,
  createViewWeek,
} from '@schedule-x/calendar'
import { createDragAndDropPlugin } from '@schedule-x/drag-and-drop'
import { createResizePlugin } from '@schedule-x/resize'
import { createCurrentTimePlugin } from '@schedule-x/current-time'
import '@schedule-x/theme-default/dist/index.css'
import '../styles/calendar.css'
import 'temporal-polyfill/global'

import {
  belongsTogether,
  calendarColor,
  calendarControls,
  conflictingIds,
  dayToDate,
  findEventElement,
  findSlotPoint,
  firstDayOf,
  gridHeightForViewport,
  lastDayOf,
  loadRangeFor,
  mapToScheduleXEvent,
  registerControls,
  scrollToWorkingHoursWhenRendered,
  showWeekView,
  toAllDayPeriod,
  useCalendar,
  useCalendarFilters,
  useCalendarFiltersStore,
  useCalendarStore,
  useConflicts,
  useInternalEvents,
  ACCOUNT_COLORS,
  INTERNAL_CALENDAR_COLOR,
} from '@entities/calendar'
import type { CalendarEventDisplay } from '@entities/calendar'
import { currentTime } from '@shared/api/demo'
import { currentClock } from '@shared/lib/clock'
import { useGoogleCalendar } from '@features/integrations/google-calendar'
import { useGoogleCalendarStore } from '@entities/google-account'
import { useUserStore } from '@entities/user'
import { usePriorities, useSettingsStore } from '@features/settings'

const toMs = (v: unknown): number => {
  if (typeof v === 'string') return new Date(v.replace(/\[.*\]$/, '')).getTime()
  if (v && typeof v === 'object' && 'epochMilliseconds' in v) return (v as { epochMilliseconds: number }).epochMilliseconds
  return new Date(String(v)).getTime()
}

const YMD = /^\d{4}-\d{2}-\d{2}$/

const clockLocale = () => (currentClock() === '12h' ? 'en-US' : 'en-GB')

const isTouchDevice = () => window.matchMedia('(pointer: coarse)').matches

const initialDate = (raw: unknown): Temporal.PlainDate => {
  if (typeof raw === 'string' && YMD.test(raw)) {
    try {
      return Temporal.PlainDate.from(raw)
    } catch {
      return Temporal.Now.plainDateISO()
    }
  }
  return Temporal.Now.plainDateISO()
}

const movedPeriod = (stored: CalendarEventDisplay, start: unknown, end: unknown) => {
  if (stored.all_day) {
    const [firstDay, lastDay] = [String(start), String(end)]
    const moved = firstDay !== firstDayOf(stored) || lastDay !== lastDayOf(stored)
    return moved ? toAllDayPeriod(firstDay, lastDay) : null
  }

  const [startMs, endMs] = [toMs(start), toMs(end)]
  const moved = startMs !== toMs(stored.start_at) || endMs !== toMs(stored.end_at)
  return moved ? { start_at: new Date(startMs).toISOString(), end_at: new Date(endMs).toISOString() } : null
}

export const useCalendarApp = () => {
  const googleCalendarStore = useGoogleCalendarStore()
  const calendarStore = useCalendarStore()
  const userStore = useUserStore()
  const settingsStore = useSettingsStore()
  const filtersStore = useCalendarFiltersStore()
  const route = useRoute()
  const router = useRouter()

  const { events } = storeToRefs(calendarStore)
  const { loadViewEvents } = useCalendar()
  const { updateEvent } = useInternalEvents()
  const { isSearching, visibleEvents, matchesSearch } = useCalendarFilters()
  const { syncAllAccounts } = useGoogleCalendar()
  const { priorityOf } = usePriorities()
  const { kept, load: loadKept } = useConflicts()
  const conflicts = computed(() => conflictingIds(visibleEvents.value, kept.value, currentTime()))

  const isRefreshing = ref(false)
  const focusedEventId = ref<string | null>(typeof route.query.focus === 'string' ? route.query.focus : null)
  const focusedTitle = ref<string | null>(null)

  const replaceCalendarQuery = async (updates: Record<string, string | null | undefined>) => {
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

  const openEventView = (event: { id: string }) => replaceCalendarQuery({
    eventId: event.id,
    action: null,
    eventStart: null,
    eventEnd: null,
    eventAllDay: null,
  })

  const openEventCreate = (prefill: { date: { start: Date; end: Date }; all_day: boolean }) => replaceCalendarQuery({
    eventId: null,
    action: 'create',
    eventStart: prefill.date.start.toISOString(),
    eventEnd: prefill.date.end.toISOString(),
    eventAllDay: String(prefill.all_day),
  })

  // Opens the time grid on working hours. Called only on first render and when
  // the view/date changes, so the user's own scrolling is left alone.
  const calendarRoot = (): HTMLElement | undefined => (calendarApp as any).$app?.elements.calendarWrapper

  const scrollToWorkingHours = () => scrollToWorkingHoursWhenRendered(calendarRoot)

  const buildCalendarsConfig = () => {
    const accounts = googleCalendarStore.accounts
    const prefs = settingsStore.preferences
    const config: Record<string, any> = {}

    const userId = userStore.user?.id
    if (userId) {
      config[`internal_${userId}`] = calendarColor(`internal_${userId}`, prefs?.eventsColors['internal'] ?? INTERNAL_CALENDAR_COLOR)
    }

    accounts.forEach((account, index) => {
      config[account.id] = calendarColor(account.id, prefs?.eventsColors[account.id] ?? ACCOUNT_COLORS[index % ACCOUNT_COLORS.length]!)
    })

    return config
  }

  const calendarApp = createCalendar({
    locale: clockLocale(),
    firstDayOfWeek: 1,
    selectedDate: initialDate(route.query.date),
    calendars: buildCalendarsConfig(),
    // Full day on purpose: events outside business hours must stay reachable.
    // The grid is scrolled to working hours instead (see scrollToWorkingHours).
    dayBoundaries: { start: '00:00', end: '24:00' },
    weekOptions: {
      eventWidth: 97,
      eventOverlap: false,
      gridHeight: gridHeightForViewport(window.innerHeight),
    },
    timezone: Temporal.Now.timeZoneId(),
    views: [
      createViewDay(),
      createViewWeek(),
      createViewMonthGrid(),
      createViewMonthAgenda(),
      createViewList(),
    ],
    events: [],
    callbacks: {
      onRender() {
        scrollToWorkingHours()
      },
      onRangeUpdate(range) {
        loadViewEvents(loadRangeFor(range))
        scrollToWorkingHours()
      },
      onEventClick(event) {
        const storeEvent = events.value.find((e) => e.id === String(event.id))
        if (storeEvent) {
          openEventView(storeEvent)
        }
      },
      onClickDateTime(dateTime) {
        const from = dateTime.with({ minute: dateTime.minute < 30 ? 0 : 30, second: 0, millisecond: 0 })
        const start = new Date(from.epochMilliseconds)
        openEventCreate({ date: { start, end: new Date(start.getTime() + 60 * 60 * 1000) }, all_day: false })
      },
      onClickDate(date) {
        const d = dayToDate(date.toString())
        openEventCreate({ date: { start: d, end: d }, all_day: true })
      },
      onBeforeEventUpdate(oldEvent) {
        const storeEvent = events.value.find((e) => e.id === String(oldEvent.id))
        return storeEvent?.source === 'internal'
      },
      async onEventUpdate(updatedEvent) {
        const storeEvent = events.value.find((e) => e.id === String(updatedEvent.id))
        if (!storeEvent || storeEvent.source !== 'internal') return

        const period = movedPeriod(storeEvent, updatedEvent.start, updatedEvent.end)
        if (!period) return

        const result = await updateEvent(storeEvent.id, period) as { start_at: string; end_at: string } | null

        if (result) {
          const idx = events.value.findIndex((e) => e.id === storeEvent.id)
          const currentEvent = events.value[idx]
          if (currentEvent) {
            events.value[idx] = { ...currentEvent, start_at: result.start_at, end_at: result.end_at }
          }
        }
      },
    },
  }, [
    ...(isTouchDevice() ? [] : [createDragAndDropPlugin(), createResizePlugin()]),
    createCurrentTimePlugin(),
  ])

  const searchClassesOf = (event: CalendarEventDisplay) => {
    if (!isSearching.value) return []
    if (event.id === focusedEventId.value) return ['is-search-match', 'is-search-focus']
    return [matchesSearch(event) ? 'is-search-match' : 'is-search-dim']
  }

  const selected = computed(() => (route.query.action ? undefined : visibleEvents.value.find(({ id }) => id === route.query.eventId)))

  const selectionClassesOf = (event: CalendarEventDisplay) => {
    if (!selected.value) return []
    if (event.id === selected.value.id) return ['is-selected']
    return belongsTogether(selected.value, event, conflicts.value) ? [] : ['is-beside']
  }

  const classesOf = (event: CalendarEventDisplay) => {
    const priority = priorityOf(event)
    return [...searchClassesOf(event), ...selectionClassesOf(event), ...(priority === 'normal' || event.cancelled ? [] : [`is-${priority}-priority`]), ...(conflicts.value.has(event.id) ? ['is-conflict'] : [])]
  }

  const scrollToFocusedEvent = (id: string, attempt = 0) => {
    const element = findEventElement(calendarRoot(), id)
    if (element) {
      element.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    if (attempt < 10) setTimeout(() => scrollToFocusedEvent(id, attempt + 1), 100)
  }

  watch([events, focusedEventId], () => {
    const id = focusedEventId.value
    if (!id || focusedTitle.value) return
    const event = events.value.find((e) => e.id === id)
    if (!event) return
    focusedTitle.value = event.title
    filtersStore.setSearchQuery(event.title)
    nextTick(() => scrollToFocusedEvent(id))
  }, { immediate: true })

  watch(() => filtersStore.searchQuery, (query) => {
    if (focusedTitle.value && query !== focusedTitle.value) {
      focusedEventId.value = null
      focusedTitle.value = null
    }
  })

  watch([visibleEvents, conflicts, selected, isSearching, () => filtersStore.matchedIds, () => googleCalendarStore.accounts, focusedEventId, () => settingsStore.preferences?.priorities], () => {
    calendarApp.events.set(visibleEvents.value.map((e) => mapToScheduleXEvent(e, classesOf(e))))
  }, { immediate: true })

  watch(
    () => settingsStore.preferences,
    () => {
      const newConfig = buildCalendarsConfig()
      const internalApp = (calendarApp as any).$app
      if (internalApp?.calendarState?.calendars) {
        internalApp.calendarState.calendars.value = newConfig
      }
    },
  )

  watch(clockLocale, (locale) => {
    const config = (calendarApp as any).$app?.config
    if (config?.locale) config.locale.value = locale
  })

  const currentRange = () => (calendarApp as any).$app?.calendarState.range.value

  const resizeGrid = () => {
    const weekOptions = (calendarApp as any).$app?.config.weekOptions
    if (!weekOptions) return
    const gridHeight = gridHeightForViewport(window.innerHeight)
    if (weekOptions.value.gridHeight === gridHeight) return
    weekOptions.value = { ...weekOptions.value, gridHeight }
  }

  useEventListener(window, 'resize', useDebounceFn(resizeGrid, 150))

  onMounted(() => {
    void loadKept()
    const range = currentRange()
    if (range) {
      loadViewEvents(loadRangeFor(range))
    }
    if (route.query.date || route.query.focus) replaceCalendarQuery({ date: null, focus: null })
  })

  // A background sync (middleware, settings) bumps syncVersion when Google had
  // new data; reload the visible range so the grid updates in place.
  watch(
    () => googleCalendarStore.syncVersion,
    () => {
      if (isRefreshing.value) return
      const range = currentRange()
      if (range) loadViewEvents(loadRangeFor(range))
    },
  )

  const refreshEvents = async () => {
    if (isRefreshing.value) return
    isRefreshing.value = true
    try {
      await syncAllAccounts({ force: true })

      const range = currentRange()
      if (range) await loadViewEvents(loadRangeFor(range))
    } finally {
      isRefreshing.value = false
    }
  }

  registerControls(calendarControls, {
    showCurrentWeek: () => showWeekView(calendarApp, Temporal.Now.plainDateISO()),
    slotPoint: (date) => findSlotPoint(calendarRoot(), date),
    eventElement: (id) => findEventElement(calendarRoot(), id),
  })

  return { calendarApp, openEventCreate, openEventView, refreshEvents, isRefreshing }
}
