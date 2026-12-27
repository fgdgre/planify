import { resolveAppPath, type TourStep, type TourTarget } from '@shared/api/demo'
import { NEW_NOTE } from '@shared/constants/note-panel'
import { ROUTES } from '@shared/constants/routes'
import type {
  CalendarControls,
  CalendarEventDisplay,
  CalendarSearchControls,
  EventSidebarControls,
} from '@entities/calendar'
import { beat, click, findOptional, glideTo, highlight } from './choreography'
import {
  ACCOUNT_HIDDEN_MS,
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
  showAccount: (visible: boolean) => void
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
  noteIds: string[]
  openedSidebar: boolean
  navigatedTo?: string
}

export type TourRecords = Partial<Record<TourStep, StepRecord>>

const newRecord = (): StepRecord => ({ noteIds: [], openedSidebar: false })

const MEETING_TITLE = 'Design sync'
const NOTE_TEXT = 'Ship the reporting export first.'

const stripTimezone = (iso: string) => iso.replace(/\[.*\]$/, '')
const startMs = (event: CalendarEventDisplay) => new Date(stripTimezone(event.start_at)).getTime()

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

const steps: Record<TourStep, (env: TourEnv, record: StepRecord) => Promise<void>> = {
  1: async (env) => {
    await showWeekView(env)
    await waitForEvents(env)
    await beat(STEP_SETTLE_MS, env)

    await glideTo(env, await findOptional(() => env.target('accountToggle'), env))
    await click(env)
    env.showAccount(false)
    try {
      await beat(ACCOUNT_HIDDEN_MS, env)
      await click(env)
    } finally {
      env.showAccount(true)
    }
  },

  2: async (env, record) => {
    await showWeekView(env)
    const events = await waitForEvents(env)
    await beat(STEP_SETTLE_MS, env)

    const meeting = events.filter(({ title }) => title === MEETING_TITLE).sort((a, b) => startMs(a) - startMs(b))[0]
    if (!meeting) throw new Error(`No "${MEETING_TITLE}" event found`)

    const calendar = await calendarOf(env)
    await glideTo(env, await findOptional(() => calendar.eventElement(meeting.id), env))
    await click(env)
    record.openedSidebar = true
    await env.navigate({ path: resolveAppPath(ROUTES.CALENDAR), query: { eventId: meeting.id, eventNoteId: NEW_NOTE } })

    const sidebar = await waitFor(
      () => {
        const current = env.eventSidebar()
        return current?.selectedEvent?.id === meeting.id && current.isNoteOpen && current
      },
      { what: 'an empty note', signal: env.signal },
    )
    const known = sidebar.eventNotes.map(({ id }) => id)
    await beat(SIDEBAR_SETTLE_MS, env)

    await typeText(NOTE_TEXT, sidebar.setNoteContent, env)
    await beat(BEFORE_SAVE_MS, env)
    await glideTo(env, await findOptional(() => env.target('sidebarSubmit'), env))
    await click(env)
    await sidebar.submit()
    record.noteIds.push(...sidebar.eventNotes.map(({ id }) => id).filter((id) => !known.includes(id)))

    await beat(SIDEBAR_SETTLE_MS, env)
    await highlight(env, await findOptional(() => env.target('eventNotes'), env))
  },

  3: async (env, record) => {
    await closeSidebars(env)
    await beat(STEP_SETTLE_MS, env)
    await goToPageThroughNav(env, record, { nav: 'dashboardNav', path: ROUTES.HOME, highlight: ['overlap', 'dayPlan'] })
  },

  4: async (env, record) => {
    await closeSidebars(env)
    await beat(STEP_SETTLE_MS, env)
    await goToPageThroughNav(env, record, { nav: 'notificationsNav', path: ROUTES.NOTIFICATIONS, highlight: ['notificationsList'] })
  },

  5: async (env) => {
    await closeSidebars(env)
    env.visuals.hide()
    await env.navigate({ path: resolveAppPath(ROUTES.HOME), query: {} })
  },
}

/**
 * Clicks a nav item with the ghost cursor and cross-fades the page content
 * around the route change, so the swap never looks like a lag followed by a jump.
 */
async function goToPageThroughNav(
  env: TourEnv,
  record: StepRecord,
  { nav, path, highlight: targets }: { nav: TourTarget; path: string; highlight: TourTarget[] },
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
    const target = await findOptional(() => targets.map(env.target).find(Boolean), env, 4000)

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

  if (record.noteIds.length) {
    const sidebar = await waitFor(env.eventSidebar, { what: 'the event sidebar', signal: env.signal })
    for (const id of [...record.noteIds]) {
      throwIfAborted(env.signal)
      if (!(await sidebar.deleteNote(id))) throw new Error('Could not delete the note the tour wrote')
      record.noteIds = record.noteIds.filter((recorded) => recorded !== id)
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
