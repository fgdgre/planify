import { resolveAppPath, type TourStep, type TourTarget } from '@shared/api/demo'
import { ROUTES } from '@shared/constants/routes'
import type {
  CalendarControls,
  CalendarEventDisplay,
  CalendarSearchControls,
  EventSidebarControls,
} from '@entities/calendar'
import { beat, click, findOptional, glideTo, highlight, pulse, scrollThrough } from './choreography'
import {
  AFTER_SAVE_MS,
  BEFORE_SAVE_MS,
  CLOSE_SETTLE_MS,
  PAGE_FADE_IN_MS,
  PAGE_FADE_OUT_MS,
  SIDEBAR_SETTLE_MS,
  STEP_SETTLE_MS,
  throwIfAborted,
  typeText,
  waitFor,
} from './timing'
import type { TourVisuals } from './visuals'

/** Everything a step may touch. All of it is typed app API, never the DOM or a selector. */
export interface TourEnv {
  navigate: (location: { path: string; query?: Record<string, string> }) => Promise<unknown>
  currentPath: () => string
  calendar: () => CalendarControls | null
  eventSidebar: () => EventSidebarControls | null
  events: () => CalendarEventDisplay[]
  /** The range the calendar currently shows (ISO instants), once known. */
  viewRange: () => { start: string; end: string } | null
  searchBox: () => CalendarSearchControls | null
  /** Elements components published for the tour to point at; null when not on screen. */
  target: (name: TourTarget) => HTMLElement | null
  /** Ghost cursor, rings and glow. */
  visuals: TourVisuals
  now: () => Date
  reducedMotion: boolean
  signal: AbortSignal
  /** Source of typing jitter; defaults to `Math.random`. */
  random?: () => number
}

export interface StepRecord {
  createdEventIds: string[]
  searchTyped: boolean
  openedSidebar: boolean
  navigatedTo?: string
}

export type TourRecords = Partial<Record<TourStep, StepRecord>>

const newRecord = (): StepRecord => ({ createdEventIds: [], searchTyped: false, openedSidebar: false })

const CLIENT_CALL_TITLE = 'Client call'
const STANDUP_TITLE = 'Acme standup'
const SEARCH_TEXT = 'acme'

const stripTimezone = (iso: string) => iso.replace(/\[.*\]$/, '')
const startMs = (event: CalendarEventDisplay) => new Date(stripTimezone(event.start_at)).getTime()

const atHour = (day: Date, hour: number) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0)

/**
 * Closes the event/note sidebar if one is open and waits for it to be gone, so
 * two panels (or a panel and a popover) are never on screen at once.
 */
async function closeSidebars(env: TourEnv): Promise<void> {
  if (!env.eventSidebar()?.mode) return

  await env.navigate({ path: env.currentPath(), query: {} })
  await waitFor(() => !env.eventSidebar()?.mode, { what: 'the sidebar to close', signal: env.signal })
  await beat(CLOSE_SETTLE_MS, env)
}

/** Calendar page with the week view on screen, sidebar closed and search empty. */
async function showWeekView(env: TourEnv): Promise<void> {
  env.searchBox()?.setQuery('')
  await closeSidebars(env)
  await env.navigate({ path: resolveAppPath(ROUTES.CALENDAR), query: {} })

  const calendar = await waitFor(env.calendar, { what: 'the calendar', signal: env.signal })
  calendar.showCurrentWeek()
}

/**
 * Events of the week being shown. Waits until the calendar's range covers today
 * and holds events inside it, so events left over from another range (or none
 * yet) are never mistaken for the current week.
 */
async function waitForEvents(env: TourEnv): Promise<CalendarEventDisplay[]> {
  return waitFor(
    () => {
      const range = env.viewRange()
      if (!range) return null

      const from = new Date(range.start).getTime()
      const to = new Date(range.end).getTime()
      const now = env.now().getTime()
      if (now < from || now > to) return null

      const inRange = env.events().filter((event) => startMs(event) >= from && startMs(event) <= to)
      return inRange.length ? inRange : null
    },
    { what: 'calendar events', signal: env.signal },
  )
}

/** Calendar handle; the week view is on screen by now, so it must exist. */
const calendarOf = (env: TourEnv) => waitFor(env.calendar, { what: 'the calendar', signal: env.signal })

/** Opens the create sidebar on `start`, types the title, saves; returns the new event's id. */
async function createClientCall(env: TourEnv, start: Date, end: Date, record: StepRecord): Promise<void> {
  await env.navigate({
    path: resolveAppPath(ROUTES.CALENDAR),
    query: {
      action: 'create',
      eventStart: start.toISOString(),
      eventEnd: end.toISOString(),
      eventAllDay: 'false',
    },
  })

  const sidebar = await waitFor(
    () => env.eventSidebar()?.mode === 'create' && env.eventSidebar(),
    { what: 'the create event sidebar', signal: env.signal },
  )
  await beat(SIDEBAR_SETTLE_MS, env)

  await typeText(CLIENT_CALL_TITLE, sidebar.setTitle, env)
  await beat(BEFORE_SAVE_MS, env)

  await glideTo(env, await findOptional(() => env.target('sidebarSubmit'), env))
  await click(env)
  const remember = (id: string) => {
    if (!record.createdEventIds.includes(id)) record.createdEventIds.push(id)
  }

  await sidebar.submit()
  if (sidebar.selectedEvent?.title === CLIENT_CALL_TITLE) remember(sidebar.selectedEvent.id)

  const saved = await waitFor(
    () => {
      const current = env.eventSidebar()
      return current?.mode === 'view' && current.selectedEvent?.title === CLIENT_CALL_TITLE && current.selectedEvent
    },
    { what: 'the saved event', signal: env.signal },
  )
  remember(saved.id)
}

/** Points at an event in the grid with a single pulse, once it has rendered. */
async function pulseEvent(env: TourEnv, id: string): Promise<void> {
  const calendar = await calendarOf(env)
  await pulse(env, await findOptional(() => calendar.eventElement(id), env))
}

const steps: Record<TourStep, (env: TourEnv, record: StepRecord) => Promise<void>> = {
  /** The unified week grid: the tour only settles on it. */
  1: async (env) => {
    await showWeekView(env)
    await beat(STEP_SETTLE_MS, env)
  },

  2: async (env, record) => {
    await showWeekView(env)
    await waitForEvents(env)
    await beat(STEP_SETTLE_MS, env)

    const start = atHour(env.now(), 14)
    const end = atHour(env.now(), 15)
    const calendar = await calendarOf(env)

    await glideTo(env, calendar.slotPoint(start))
    await click(env)

    record.openedSidebar = true
    await createClientCall(env, start, end, record)
    await beat(AFTER_SAVE_MS, env)
    // The sidebar covers the grid's right side: close it so the new event is seen landing.
    await closeSidebars(env)
    await pulseEvent(env, record.createdEventIds.at(-1)!)
  },

  /** Opens the Acme standup, rings its notes and opens the first one. */
  3: async (env, record) => {
    await showWeekView(env)
    const events = await waitForEvents(env)
    await beat(STEP_SETTLE_MS, env)

    const standup = events
      .filter((event) => event.title === STANDUP_TITLE)
      .sort((a, b) => startMs(a) - startMs(b))[0]
    if (!standup) throw new Error(`No "${STANDUP_TITLE}" event found`)

    const calendar = await calendarOf(env)
    await glideTo(env, await findOptional(() => calendar.eventElement(standup.id), env))
    await click(env)
    record.openedSidebar = true
    await env.navigate({ path: resolveAppPath(ROUTES.CALENDAR), query: { eventId: standup.id } })

    const sidebar = await waitFor(
      () => {
        const current = env.eventSidebar()
        return current?.selectedEvent?.id === standup.id && current.eventNotes.length > 0 && current
      },
      { what: 'the event notes', signal: env.signal },
    )
    await beat(SIDEBAR_SETTLE_MS, env)

    const notes = await findOptional(() => env.target('eventNotes'), env)
    await highlight(env, notes)
    await glideTo(env, notes)
    await click(env)
    env.visuals.clearGlow()
    await sidebar.openNote(sidebar.eventNotes[0]!)
    await beat(SIDEBAR_SETTLE_MS, env)
  },

  /** Types "acme" into the search box and rings the matches. */
  4: async (env, record) => {
    await showWeekView(env)
    await waitForEvents(env)
    await beat(STEP_SETTLE_MS, env)

    const searchBox = await waitFor(env.searchBox, { what: 'the calendar search', signal: env.signal })
    await glideTo(env, await findOptional(() => env.target('searchBox'), env))
    await click(env)
    record.searchTyped = true
    await typeText(SEARCH_TEXT, searchBox.setQuery, env)

    await highlight(env, await findOptional(() => env.target('searchResults'), env))
  },

  5: async (env, record) => {
    env.searchBox()?.setQuery('')
    await closeSidebars(env)
    await beat(STEP_SETTLE_MS, env)
    await goToPageThroughNav(env, record, { nav: 'dashboardNav', path: ROUTES.HOME, highlight: 'statsRow' })
  },

  6: async (env, record) => {
    await closeSidebars(env)
    await beat(STEP_SETTLE_MS, env)
    await goToPageThroughNav(env, record, { nav: 'notificationsNav', path: ROUTES.NOTIFICATIONS, highlight: 'notificationsList' })
  },

  7: async (env, record) => {
    await closeSidebars(env)
    await beat(STEP_SETTLE_MS, env)
    await goToPageThroughNav(env, record, { nav: 'settingsNav', path: ROUTES.SETTINGS })
    await scrollThrough(env, await findOptional(() => env.target('settingsPage'), env, 4000))
  },
}

/**
 * Clicks a nav item with the ghost cursor and cross-fades the page content
 * around the route change, so the swap never looks like a lag followed by a jump.
 */
async function goToPageThroughNav(
  env: TourEnv,
  record: StepRecord,
  { nav, path, highlight: highlightTarget }: { nav: TourTarget; path: string; highlight?: TourTarget },
): Promise<void> {
  await glideTo(env, await findOptional(() => env.target(nav), env))
  await click(env)

  const content = env.target('pageContent')
  try {
    if (content) {
      env.visuals.fadeContent(content, false, PAGE_FADE_OUT_MS)
      await beat(PAGE_FADE_OUT_MS, env)
    }

    record.navigatedTo = resolveAppPath(path)
    await env.navigate({ path: resolveAppPath(path), query: {} })
    const target = highlightTarget ? await findOptional(() => env.target(highlightTarget), env, 4000) : null

    if (content) {
      env.visuals.fadeContent(content, true, PAGE_FADE_IN_MS)
      await beat(PAGE_FADE_IN_MS, env)
    }
    await highlight(env, target)
  } finally {
    if (content) env.visuals.fadeContent(content, true, 0)
  }
}

async function cleanupStep(record: StepRecord, env: TourEnv): Promise<void> {
  env.visuals.hide()

  if (record.searchTyped) {
    env.searchBox()?.setQuery('')
    record.searchTyped = false
  }

  if (record.createdEventIds.length) {
    const sidebar = await waitFor(env.eventSidebar, { what: 'the event sidebar', signal: env.signal })
    for (const id of [...record.createdEventIds]) {
      throwIfAborted(env.signal)
      if (!(await sidebar.deleteEvent(id, { silent: true }))) throw new Error('Could not delete the event the tour created')
      record.createdEventIds = record.createdEventIds.filter((recorded) => recorded !== id)
    }
  }

  if (record.openedSidebar) {
    await closeSidebars(env)
    record.openedSidebar = false
  }

  if (record.navigatedTo && env.currentPath() === record.navigatedTo) {
    await env.navigate({ path: resolveAppPath(ROUTES.CALENDAR), query: {} })
  }
  record.navigatedTo = undefined
}

/**
 * Performs one tour step. Rejects when the step cannot run; the director turns
 * that into `step-failed`. Whatever the previous step left on screen is cleared first.
 */
export const runTourStep = async (step: TourStep, env: TourEnv, records: TourRecords = {}): Promise<void> => {
  env.visuals.clearGlow()

  const previous = records[step]
  if (previous) await cleanupStep(previous, env)

  const record = newRecord()
  records[step] = record
  await steps[step](env, record)
}
