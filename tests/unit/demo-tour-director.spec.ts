import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTourDirector } from '@features/demo-tour/director'
import type { TourEnv } from '@features/demo-tour/steps'
import type { CalendarEventDisplay, EventSidebarControls } from '@entities/calendar'
import { __resetDemoModeForTests, type DemoMessageBody } from '@shared/api/demo'

const landing = (extra: object) => ({ source: 'planify-landing', version: 1, ...extra })

const NOW = new Date(2026, 9, 22, 10, 30)
const iso = (hour: number, day = 22) => new Date(2026, 9, day, hour).toISOString()

const event = (id: string, title: string, start_at: string): CalendarEventDisplay => ({
  id, title, start_at, end_at: start_at, all_day: false, source: 'internal',
})

const standup = event('s1', 'Acme standup', iso(9, 19))
const meeting = event('d1', 'Design sync', iso(11))
const NOTE = 'Ship the reporting export first.'

/** Fake elements the tour can point at; `getBoundingClientRect` is all the choreography reads. */
const fakeElement = (name: string) => {
  const el = document.createElement('div')
  el.dataset.name = name
  el.getBoundingClientRect = () => ({ left: 100, top: 100, width: 40, height: 20, right: 140, bottom: 120, x: 100, y: 100, toJSON: () => ({}) })
  return el
}

function setup({ events = [standup, meeting], reducedMotion = true, withTargets = true } = {}) {
  /** Everything visible or audible about a step, in order, with the fake clock at the time it happened. */
  const log: string[] = []
  const timeline: Array<{ entry: string; at: number }> = []
  const startedAt = Date.now()
  const mark = (entry: string) => {
    log.push(entry)
    timeline.push({ entry, at: Date.now() - startedAt })
  }
  const sent: DemoMessageBody[] = []
  const typed: string[] = []
  const accounts: boolean[] = []
  const targetElements = Object.fromEntries(
    ['calendarGrid', 'accountToggle', 'sidebarSubmit', 'eventNotes', 'dashboardNav', 'dayPlan', 'overlap', 'notificationsNav', 'notificationsList', 'pageContent'].map((name) => [name, fakeElement(name)]),
  )
  const searchQueries: string[] = []
  const viewRange = { start: new Date(2026, 9, 19).toISOString(), end: new Date(2026, 9, 26).toISOString() }
  const navigations: Array<{ path: string; query?: Record<string, string> }> = []
  const notes = [{ id: 'mine' }]
  let createdCount = 0
  let currentPath = '/demo/calendar'
  events = [...events]

  const sidebar = {
    mode: null as EventSidebarControls['mode'],
    selectedEvent: null as CalendarEventDisplay | null,
    eventNotes: [] as unknown[],
    isNoteOpen: false,
    setNoteContent: vi.fn((content: string) => {
      typed.push(content)
      mark(`type:${content}`)
    }),
    submit: vi.fn(async () => {
      mark('save')
      notes.push({ id: `new${++createdCount}` })
      sidebar.eventNotes = [...notes]
      sidebar.isNoteOpen = false
    }),
    deleteNote: vi.fn(async (id: string) => {
      mark(`delete:${id}`)
      const index = notes.findIndex((candidate) => candidate.id === id)
      if (index >= 0) notes.splice(index, 1)
      return true
    }),
  }
  const calendar = {
    showCurrentWeek: vi.fn(),
    slotPoint: vi.fn(() => ({ x: 300, y: 400 })),
    eventElement: vi.fn((id: string) => fakeElement(`event:${id}`)),
  }
  const visuals = {
    moveCursorTo: vi.fn((point: { x: number; y: number }) => mark(`cursor:${point.x},${point.y}`)),
    ripple: vi.fn(() => mark('ripple')),
    glow: vi.fn((el: HTMLElement) => mark(`glow:${el.dataset.name}`)),
    clearGlow: vi.fn(() => mark('clear-glow')),
    pulse: vi.fn((el: HTMLElement) => mark(`pulse:${el.dataset.name}`)),
    fadeContent: vi.fn((el: HTMLElement, visible: boolean) => mark(`fade:${el.dataset.name}:${visible ? 'in' : 'out'}`)),
    hide: vi.fn(() => mark('hide')),
  }

  // The router drives the (fake) sidebar the way the real route watcher does.
  const navigate = vi.fn(async (location: { path: string; query?: Record<string, string> }) => {
    navigations.push(location)
    currentPath = location.path
    const query = location.query ?? {}
    mark(`navigate:${query.eventNoteId ? 'note' : query.eventId ? 'event' : location.path}`)
    sidebar.mode = query.eventId ? 'view' : null
    sidebar.selectedEvent = events.find((e) => e.id === query.eventId) ?? null
    sidebar.eventNotes = query.eventId ? [...notes] : []
    sidebar.isNoteOpen = query.eventNoteId === 'new'
  })

  const director = createTourDirector({
    send: (body) => sent.push(body),
    onTakeControl: () => visuals.hide(),
    createEnv: (signal): TourEnv => ({
      navigate,
      currentPath: () => currentPath,
      calendar: () => calendar,
      eventSidebar: () => sidebar as unknown as EventSidebarControls,
      events: () => events,
      viewRange: () => viewRange,
      searchBox: () => ({ setQuery: (value) => { searchQueries.push(value) } }),
      showAccount: (visible) => { accounts.push(visible); mark(`account:${visible ? 'on' : 'off'}`) },
      target: (name) => (withTargets ? targetElements[name] ?? null : null),
      visuals,
      now: () => NOW,
      reducedMotion,
      signal,
    }),
  })

  const step = (n: number) => director.handleLandingMessage(landing({ type: 'step', step: n }))
  const types = () => sent.map((m) => m.type)

  return { director, step, notes, accounts, sent, types, typed, searchQueries, navigations, sidebar, calendar, visuals, log, timeline, targetElements }
}

beforeEach(() => {
  vi.useFakeTimers()
  window.history.pushState({}, '', '/demo/calendar')
  __resetDemoModeForTests()
})

afterEach(() => {
  vi.useRealTimers()
  window.history.pushState({}, '', '/')
  __resetDemoModeForTests()
})

describe('what each step does', () => {
  it('step 1 shows the week and switches one account off and on again', async () => {
    const { step, calendar, accounts, sent } = setup()
    step(1)
    await vi.runAllTimersAsync()

    expect(calendar.showCurrentWeek).toHaveBeenCalled()
    expect(accounts).toEqual([false, true])
    expect(sent).toEqual([{ type: 'step-done', step: 1 }])
  })

  it('step 2 writes a note into the meeting', async () => {
    const { step, navigations, typed, sidebar, sent } = setup()
    step(2)
    await vi.runAllTimersAsync()

    expect(navigations.at(-1)).toEqual({ path: '/demo/calendar', query: { eventId: 'd1', eventNoteId: 'new' } })
    expect(typed).toEqual([NOTE])
    expect(sidebar.submit).toHaveBeenCalledTimes(1)
    expect(sent).toEqual([{ type: 'step-done', step: 2 }])
  })

  it('step 3 goes to Home and rings the overlap, or the day when nothing overlaps', async () => {
    const first = setup()
    first.step(3)
    await vi.runAllTimersAsync()
    expect(first.navigations.at(-1)).toEqual({ path: '/demo', query: {} })
    expect(first.log).toContain('glow:overlap')

    const second = setup()
    delete second.targetElements.overlap
    second.step(3)
    await vi.runAllTimersAsync()
    expect(second.log).toContain('glow:dayPlan')
  })

  it('step 4 goes to the notifications page', async () => {
    const { step, navigations, sent } = setup()
    step(4)
    await vi.runAllTimersAsync()

    expect(navigations.at(-1)).toEqual({ path: '/demo/notifications', query: {} })
    expect(sent).toEqual([{ type: 'step-done', step: 4 }])
  })

  it('step 5 leaves the visitor on Home with nothing on top', async () => {
    const { step, navigations, visuals, sent } = setup()
    step(5)
    await vi.runAllTimersAsync()

    expect(navigations.at(-1)).toEqual({ path: '/demo', query: {} })
    expect(visuals.hide).toHaveBeenCalled()
    expect(sent).toEqual([{ type: 'step-done', step: 5 }])
  })
})

describe('failures', () => {
  it('reports step-failed instead of throwing when a step cannot run', async () => {
    const { step, sent } = setup({ events: [standup] })
    step(2)
    await vi.runAllTimersAsync()

    expect(sent).toEqual([{ type: 'step-failed', step: 2, reason: 'No "Design sync" event found' }])
  })

  it('reports a timeout when the app never gets ready', async () => {
    const { step, sent } = setup({ events: [] })
    step(2)
    await vi.runAllTimersAsync()

    expect(sent).toEqual([{ type: 'step-failed', step: 2, reason: 'Timed out waiting for calendar events' }])
  })
})

describe('visitor control', () => {
  it('stops the running step and reports it once', async () => {
    const { director, step, types, typed } = setup({ reducedMotion: false })
    step(2)
    await vi.advanceTimersByTimeAsync(250)
    director.takeControlFromTour()
    director.takeControlFromTour()
    await vi.runAllTimersAsync()

    expect(types()).toEqual(['user-took-control'])
    expect(typed).toEqual([])
  })

  it('ignores steps until resume', async () => {
    const { director, step, handle, types } = (() => {
      const s = setup()
      return { ...s, handle: s.director.handleLandingMessage }
    })()

    director.takeControlFromTour()
    step(1)
    await vi.runAllTimersAsync()
    expect(types()).toEqual(['user-took-control', 'step-ignored'])

    handle(landing({ type: 'resume' }))
    step(1)
    await vi.runAllTimersAsync()
    expect(types()).toEqual(['user-took-control', 'step-ignored', 'step-done'])
  })

  it('hands control over when the landing says the visitor chose to take it', async () => {
    const { director, step, types } = setup()

    director.handleLandingMessage(landing({ type: 'take-control' }))
    step(1)
    await vi.runAllTimersAsync()

    expect(types()).toEqual(['user-took-control', 'step-ignored'])
  })

  it('reports control again after a resume', () => {
    const { director, types } = setup()
    director.takeControlFromTour()
    director.handleLandingMessage(landing({ type: 'resume' }))
    director.takeControlFromTour()

    expect(types()).toEqual(['user-took-control', 'user-took-control'])
  })

  it('a newer step replaces the one in progress without reporting an error', async () => {
    const { step, types, typed } = setup({ reducedMotion: false })
    step(2)
    await vi.advanceTimersByTimeAsync(100)
    step(3)
    await vi.runAllTimersAsync()

    expect(types()).toEqual(['step-done'])
    expect(typed).toEqual([])
  })

  it('never leaves an account hidden when the visitor takes over in between', async () => {
    const { director, step, accounts } = setup({ reducedMotion: false })
    step(1)
    await vi.advanceTimersByTimeAsync(2200)
    expect(accounts).toEqual([false])

    director.takeControlFromTour()
    await vi.runAllTimersAsync()
    expect(accounts).toEqual([false, true])
  })

  it('shows and hides an account when the landing asks for it', () => {
    const shown: Array<[string, boolean]> = []
    const director = createTourDirector({ send: () => {}, createEnv: () => { throw new Error('no step') }, onAccount: (name, visible) => shown.push([name, visible]) })
    director.handleLandingMessage(landing({ type: 'account', name: 'studio.io', visible: false }))

    expect(shown).toEqual([['studio.io', false]])
  })
})

describe('untrusted input', () => {
  it('ignores malformed messages', async () => {
    const { director, types } = setup()
    for (const data of [null, 'x', { type: 'step', step: 1 }, landing({ type: 'step', step: 9 }), landing({ type: 'boom' })]) {
      director.handleLandingMessage(data)
    }
    await vi.runAllTimersAsync()

    expect(types()).toEqual([])
  })

  it('announces itself as ready', () => {
    const { director, sent } = setup()
    director.reportReady()

    expect(sent).toEqual([{ type: 'ready' }])
  })
})

describe('range awareness', () => {
  it('does not treat events outside the shown week as ready', async () => {
    const { step, sent } = setup({ events: [event('old', 'Design sync', iso(9, 5))] })
    step(2)
    await vi.runAllTimersAsync()

    expect(sent).toEqual([{ type: 'step-failed', step: 2, reason: 'Timed out waiting for calendar events' }])
  })
})

describe('choreography', () => {
  const withoutKeystrokes = (log: string[]) => log.filter((entry) => !entry.startsWith('type:') || entry === `type:${NOTE}`)

  it('step 1 clicks the account, waits, and clicks it again', async () => {
    const { step, log, timeline } = setup({ reducedMotion: false })
    step(1)
    await vi.runAllTimersAsync()

    expect(log).toEqual(['clear-glow', 'navigate:/demo/calendar', 'cursor:120,110', 'ripple', 'account:off', 'ripple', 'account:on'])
    const at = (entry: string) => timeline.find((item) => item.entry === entry)!.at
    expect(at('account:on') - at('account:off')).toBeGreaterThanOrEqual(1500)
  })

  it('step 2 plays its beats in order: open the meeting, type, save, ring the note', async () => {
    const { step, log } = setup({ reducedMotion: false })
    step(2)
    await vi.runAllTimersAsync()

    expect(withoutKeystrokes(log)).toEqual([
      'clear-glow',
      'navigate:/demo/calendar',
      'cursor:120,110',
      'ripple',
      'navigate:note',
      `type:${NOTE}`,
      'cursor:120,110',
      'ripple',
      'save',
      'glow:eventNotes',
    ])
  })

  it('rings the note only after the panel stopped moving', async () => {
    const { step, timeline } = setup({ reducedMotion: false })
    step(2)
    await vi.runAllTimersAsync()

    const at = (entry: string) => timeline.find((item) => item.entry === entry)!.at
    expect(at('glow:eventNotes') - at('save')).toBeGreaterThanOrEqual(400)
  })

  it('types one character at a time, never in a burst', async () => {
    const { step, timeline } = setup({ reducedMotion: false })
    step(2)
    await vi.runAllTimersAsync()

    const keystrokes = timeline.filter((t) => t.entry.startsWith('type:'))
    expect(keystrokes).toHaveLength(NOTE.length)
    keystrokes.slice(1).forEach((keystroke, index) => {
      const delay = keystroke.at - keystrokes[index]!.at
      expect(delay).toBeGreaterThanOrEqual(25)
      expect(delay).toBeLessThanOrEqual(80)
    })
  })

  it.each([
    [3, '/demo', 'overlap'],
    [4, '/demo/notifications', 'notificationsList'],
  ])('step %i clicks the menu, cross-fades the page and rings what matters', async (number, path, target) => {
    const { step, log } = setup({ reducedMotion: false })
    step(number)
    await vi.runAllTimersAsync()

    expect(log).toEqual([
      'clear-glow',
      'cursor:120,110',
      'ripple',
      'fade:pageContent:out',
      `navigate:${path}`,
      'fade:pageContent:in',
      `glow:${target}`,
      'fade:pageContent:in',
    ])
  })

  it('still performs every action when there is nothing to point at', async () => {
    const { step, log, sidebar, sent } = setup({ reducedMotion: false, withTargets: false })
    step(1)
    await vi.runAllTimersAsync()
    step(2)
    await vi.runAllTimersAsync()

    expect(log.some((entry) => entry.startsWith('glow:'))).toBe(false)
    expect(log).toContain('account:off')
    expect(sidebar.submit).toHaveBeenCalledTimes(1)
    expect(sent.map(({ type }) => type)).toEqual(['step-done', 'step-done'])
  })

  it('with reduced motion nothing waits: no pauses between beats', async () => {
    const { step, timeline, sent } = setup({ reducedMotion: true })
    step(2)
    await vi.runAllTimersAsync()

    expect(Math.max(...timeline.map((t) => t.at))).toBe(0)
    expect(sent).toEqual([{ type: 'step-done', step: 2 }])
  })

  it('hides the visuals and stops all beats the moment the visitor takes over', async () => {
    const { director, step, log, visuals } = setup({ reducedMotion: false })
    step(2)
    await vi.advanceTimersByTimeAsync(900)
    director.takeControlFromTour()
    const length = log.length
    await vi.runAllTimersAsync()

    expect(visuals.hide).toHaveBeenCalledTimes(1)
    expect(log.slice(length)).toEqual([])
  })
})

describe('replaying a step', () => {
  const ids = (notes: { id: string }[]) => notes.map(({ id }) => id)

  it('step 2 deletes the note it wrote before and writes a fresh one', async () => {
    const { step, notes, sidebar, sent } = setup()
    step(2)
    await vi.runAllTimersAsync()
    step(3)
    await vi.runAllTimersAsync()
    step(2)
    await vi.runAllTimersAsync()

    expect(sidebar.deleteNote).toHaveBeenCalledTimes(1)
    expect(ids(notes)).toEqual(['mine', 'new2'])
    expect(sent.filter((m) => m.type === 'step-failed')).toEqual([])
  })

  it('does not fail when the visitor already deleted the note', async () => {
    const { step, notes, sent } = setup()
    step(2)
    await vi.runAllTimersAsync()
    notes.splice(1, 1)
    step(2)
    await vi.runAllTimersAsync()

    expect(sent.at(-1)).toEqual({ type: 'step-done', step: 2 })
    expect(ids(notes)).toEqual(['mine', 'new2'])
  })

  it('reports step-failed when the cleanup cannot delete the note', async () => {
    const { step, sidebar, sent } = setup()
    step(2)
    await vi.runAllTimersAsync()
    sidebar.deleteNote.mockResolvedValueOnce(false)
    step(2)
    await vi.runAllTimersAsync()

    expect(sent.at(-1)).toEqual({ type: 'step-failed', step: 2, reason: 'Could not delete the note the tour wrote' })
  })

  it('remembers the note even when the visitor takes over right after saving', async () => {
    const { director, step, notes, sidebar } = setup()
    const save = sidebar.submit.getMockImplementation()!
    sidebar.submit.mockImplementationOnce(async () => {
      await save()
      director.takeControlFromTour()
    })
    step(2)
    await vi.runAllTimersAsync()
    director.handleLandingMessage(landing({ type: 'resume' }))
    step(2)
    await vi.runAllTimersAsync()

    expect(ids(notes)).toEqual(['mine', 'new2'])
  })
})
