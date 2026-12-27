import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Suspense, computed, defineComponent, h, ref, useTemplateRef } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { formStubs } from './helpers/form-stubs'

const accounts = ref<{ id: string }[]>([])
const accountsLoaded = ref(true)
const todaysEvents = ref<Record<string, unknown>[]>([])
const useSyncOnReturn = vi.fn()

vi.stubGlobal('computed', computed)
vi.stubGlobal('useTemplateRef', useTemplateRef)
vi.stubGlobal('storeToRefs', (store: unknown) => store)
vi.stubGlobal('definePageMeta', vi.fn())

const block = (id: string) => ({ template: `<div data-testid="${id}" />` })

vi.mock('@widgets/dashboard', () => ({
  useDashboard: () => ({
    accounts,
    todaysEventNotes: ref([]),
    todaysEvents,
    notesByEventId: ref(new Map()),
    buckets: ref([]),
    stats: ref([{ icon: 'lucide:bell', value: 1, label: 'Unread Notifications' }]),
    formatStart: () => '10:00',
    eventBarColor: () => 'red',
    openEventView: vi.fn(),
    openNoteInEventSidebar: vi.fn(),
    openCreateNote: vi.fn(),
    goCalendar: vi.fn(),
    handleDeleteNote: vi.fn(),
    load: vi.fn(),
  }),
}))
vi.mock('@entities/charts', () => ({ EventsLineChart: block('chart') }))
vi.mock('@entities/google-account', () => ({ useGoogleCalendarStore: () => ({ accountsLoaded }) }))
vi.mock('@features/notes', () => ({ NotesItem: block('note') }))
vi.mock('@features/notification-center', () => ({ RecentNotifications: block('dashboard-notifications') }))
vi.mock('@features/feedback', () => ({ FeedbackCheckIn: block('feedback-check-in') }))
vi.mock('@features/integrations/google-calendar', () => ({ ConnectGoogleBlock: block('connect-google'), useSyncOnReturn }))
vi.mock('@entities/calendar', () => ({
  endOf: () => new Date(),
  mapCalendarEventRowToDisplay: (event: unknown) => event,
  useEventLinks: () => ({ meetingLinkOf: () => null }),
}))
vi.mock('@shared/api/demo', () => ({ resolveAppPath: (path: string) => path, useTourTarget: vi.fn() }))

const { default: HomePage } = await import('~/pages/app/index.vue')

const openHome = async () => {
  const page = mount(defineComponent({ setup: () => () => h(Suspense, null, { default: () => h(HomePage) }) }), {
    global: { stubs: { ...formStubs, Teleport: true, NuxtLink: { template: '<a><slot /></a>' } } },
  })
  await flushPromises()
  return page
}

beforeEach(() => {
  accounts.value = [{ id: 'acc-1' }]
  accountsLoaded.value = true
  todaysEvents.value = []
  useSyncOnReturn.mockReset()
})

describe('Home', () => {
  it('starts with notifications, the schedule and its notes, then the rest', async () => {
    const html = (await openHome()).html()
    const positions = ['dashboard-notifications', 'dashboard-schedule', 'dashboard-notes', 'chart', 'Unread Notifications', 'feedback-check-in']
      .map((text) => html.indexOf(text))

    expect(positions).not.toContain(-1)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
  })

  it('offers to connect Google only when the loaded list is empty', async () => {
    expect((await openHome()).find('[data-testid="connect-google"]').exists()).toBe(false)

    accounts.value = []
    expect((await openHome()).find('[data-testid="connect-google"]').exists()).toBe(true)

    accountsLoaded.value = false
    expect((await openHome()).find('[data-testid="connect-google"]').exists()).toBe(false)
  })

  it('marks an event the person declined', async () => {
    todaysEvents.value = [
      { id: 'e1', title: 'Standup', response_status: 'declined' },
      { id: 'e2', title: 'Review', response_status: 'accepted' },
      { id: 'e3', title: 'Lunch', response_status: null },
    ]
    const page = await openHome()

    expect(page.findAll('[data-testid="dashboard-event-declined"]')).toHaveLength(1)
    expect(page.get('[data-testid="dashboard-schedule"]').text()).toContain('Declined')
  })

  it('refreshes Google events when the person comes back', async () => {
    await openHome()
    expect(useSyncOnReturn).toHaveBeenCalledTimes(1)
  })
})
