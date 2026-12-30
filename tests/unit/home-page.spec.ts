import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Suspense, computed, defineComponent, h, ref, useTemplateRef } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { CalendarEvent } from '@shared/types/calendar-event'
import { planDay, upNext, weekOf } from '@entities/calendar/helpers/day-plan'
import { daySummary, dayTitle, nextLabel } from '../../app/widgets/dashboard/helpers/labels'
import { formStubs } from './helpers/form-stubs'

const at = (hour: number, minute = 0, day = 22) => new Date(2026, 11, day, hour, minute)
const now = ref(at(10, 35))
const events = ref<CalendarEvent[]>([])
const hasNoAccounts = ref(false)
const disconnected = ref<{ id: string; email: string }[]>([])
const notes = ref<Record<string, { id: string; title: string; content_text: string }[]>>({})
const useSyncOnReturn = vi.fn()
const openEvent = vi.fn()
const openNote = vi.fn()
const addNoteTo = vi.fn()

vi.stubGlobal('computed', computed)
vi.stubGlobal('useTemplateRef', useTemplateRef)
vi.stubGlobal('definePageMeta', vi.fn())

const block = (id: string) => ({ template: `<div data-testid="${id}"><slot /></div>` })

vi.mock('@entities/calendar', async () => ({
  ...(await import('@entities/calendar/helpers/event-days')),
  PriorityMark: (await import('@entities/calendar/components/PriorityMark.vue')).default,
}))
vi.mock('@widgets/dashboard', async () => ({
  ...(await import('../../app/widgets/dashboard/helpers/labels')),
  DayEvent: (await import('../../app/widgets/dashboard/components/DayEvent.vue')).default,
  NextEvent: (await import('../../app/widgets/dashboard/components/NextEvent.vue')).default,
  WeekStrip: (await import('../../app/widgets/dashboard/components/WeekStrip.vue')).default,
  useDay: () => {
    const day = computed(() => planDay(events.value, now.value))
    const next = computed(() => upNext(events.value, now.value))
    return {
      now, day, next, hasNoAccounts, disconnected,
      week: computed(() => weekOf(events.value, now.value)),
      title: computed(() => dayTitle(now.value)),
      summary: computed(() => daySummary(day.value)),
      nextTime: computed(() => next.value && nextLabel(new Date(next.value.event.start_at), new Date(next.value.event.end_at), now.value)),
      hiddenAccounts: ref(0),
      needsYou: ref(0),
      accountsOf: () => 'Acme',
      priorityOf: ({ event }: { event: CalendarEvent }) => event.priority ?? 'normal',
      colorOf: () => 'red',
      notesOf: ({ event }: { event: CalendarEvent }) => notes.value[event.id] ?? [],
      joinLinkOf: ({ isOver }: { isOver: boolean }) => (isOver ? null : 'https://meet.google.com/abc'),
      answerLinkOf: ({ needsAnswer }: { needsAnswer: boolean }) => (needsAnswer ? 'https://calendar.google.com/x' : null),
      load: vi.fn(), openEvent, openNote, addNoteTo, openDay: vi.fn(), openCalendar: vi.fn(), createNote: vi.fn(),
    }
  },
}))
vi.mock('@features/notification-center', () => ({ RecentNotifications: block('dashboard-notifications') }))
vi.mock('@entities/notification', () => ({ useUnreadNotifications: () => ({ unreadCount: ref(2) }) }))
vi.mock('@features/feedback', () => ({ FeedbackCheckIn: block('feedback-check-in') }))
vi.mock('@features/integrations/google-calendar', () => ({ ConnectGoogleBlock: block('connect-google'), useSyncOnReturn }))
vi.mock('@shared/api/demo', () => ({ resolveAppPath: (path: string) => path, useTourTarget: vi.fn() }))

const { default: HomePage } = await import('~/pages/app/index.vue')

const event = (id: string, from: Date, to: Date, over: Partial<CalendarEvent> = {}) =>
  ({
    id, title: id, start_at: from.toISOString(), end_at: to.toISOString(), all_day: false, status: 'confirmed', is_internal: false,
    google_account_id: 'acme', response_status: 'accepted', ical_uid: null, location: null, ...over,
  }) as CalendarEvent

const openHome = async () => {
  const page = mount(defineComponent({ setup: () => () => h(Suspense, null, { default: () => h(HomePage) }) }), {
    global: { stubs: { ...formStubs, SupaIcon: true, Teleport: true, NuxtLink: { template: '<a><slot /></a>' } } },
  })
  await flushPromises()
  return page
}

beforeEach(() => {
  vi.clearAllMocks()
  hasNoAccounts.value = false
  disconnected.value = []
  notes.value = {}
  events.value = [
    event('Standup', at(9), at(9, 15)),
    event('Client call', at(11), at(12)),
    event('Design sync', at(11, 30), at(12, 30), { response_status: 'needsAction' }),
    event('Dentist', at(16), at(17)),
  ]
})

describe('Home', () => {
  it('shows the date, what is next, the day, the changes, the week and the question at the end', async () => {
    const html = (await openHome()).html()
    const positions = ['home-date', 'home-next', 'dashboard-schedule', 'dashboard-notifications', 'home-week', 'feedback-check-in'].map((id) => html.indexOf(`"${id}"`))

    expect(positions).not.toContain(-1)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
  })

  it('names the next event with a countdown and the one filled Join button', async () => {
    const page = await openHome()

    expect(page.get('[data-testid="home-next"]').text()).toContain('25 min')
    expect(page.get('[data-testid="home-next"]').text()).toContain('Client call')
    expect(page.findAll('[data-testid="dashboard-join-meeting"]')).toHaveLength(1)
  })

  it('puts now, free time and a conflict where they belong', async () => {
    const page = await openHome()
    const day = page.get('[data-testid="dashboard-schedule"]').text()

    expect(day.indexOf('Standup')).toBeLessThan(day.indexOf('10:35'))
    expect(day.indexOf('10:35')).toBeLessThan(day.indexOf('Client call'))
    expect(page.get('[data-testid="home-free"]').text()).toContain('Free for 3 h 30 min, 12:30–16:00')
    expect(page.findAll('[data-testid="home-overlap"]').map((node) => node.text())).toEqual(['Overlaps Client call by 30 min'])
  })

  it('offers an answer in Google only for an open invitation', async () => {
    const links = (await openHome()).findAll('a').filter((link) => link.text() === 'Answer in Google')

    expect(links).toHaveLength(1)
    expect(links[0]!.attributes('href')).toBe('https://calendar.google.com/x')
  })

  it('opens notes inside their event and offers one where there is none', async () => {
    notes.value = { Dentist: [{ id: 'n1', title: 'Bring papers', content_text: '' }] }
    const page = await openHome()

    await page.get('[data-testid="home-event-note"]').trigger('click')
    expect(openNote.mock.calls[0]![1]).toMatchObject({ id: 'n1' })

    const add = page.findAll('button').filter((button) => button.text() === 'Add note')
    expect(add).toHaveLength(3)
    await add[1]!.trigger('click')
    expect(addNoteTo.mock.calls[0]![0].event.id).toBe('Client call')
  })

  it('marks an event the person declined and offers no way to join it', async () => {
    events.value = [event('Offsite', at(14), at(15), { response_status: 'declined' })]
    const page = await openHome()

    expect(page.findAll('[data-testid="dashboard-event-declined"]')).toHaveLength(1)
    expect(page.find('[data-testid="home-next"]').exists()).toBe(false)
    expect(page.text()).not.toContain('Join')
  })

  it('shows tomorrow as next when the day is empty', async () => {
    events.value = [event('Early call', at(9, 0, 23), at(10, 0, 23))]
    const page = await openHome()

    expect(page.get('[data-testid="home-next"]').text()).toContain('Tomorrow')
    expect(page.get('[data-testid="dashboard-schedule"]').text()).toContain('No events today')
  })

  it('offers to connect Google without an account, and to connect again when one stopped', async () => {
    expect((await openHome()).find('[data-testid="connect-google"]').exists()).toBe(false)

    hasNoAccounts.value = true
    disconnected.value = [{ id: 'a', email: 'me@acme.test' }]
    const page = await openHome()

    expect(page.find('[data-testid="connect-google"]').exists()).toBe(true)
    expect(page.get('[data-testid="home-reconnect"]').text()).toContain('Connect me@acme.test again')
  })

  it('refreshes Google events when the person comes back', async () => {
    await openHome()
    expect(useSyncOnReturn).toHaveBeenCalledTimes(1)
  })
})
