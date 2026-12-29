import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, reactive, ref, watch } from 'vue'
import type { CalendarEvent } from '@shared/types/calendar-event'

const NOW = new Date(2026, 11, 27, 10, 35)
const route = reactive({ query: {} as Record<string, string> })
const replace = vi.fn()
Object.entries({ computed, ref, watch, storeToRefs: (store: unknown) => store, useRoute: () => route, useRouter: () => ({ replace, push: vi.fn() }) })
  .forEach(([name, value]) => vi.stubGlobal(name, value))

const allEvents = ref<CalendarEvent[]>([])
const hiddenSources = ref<string[]>([])
const googleStore = reactive({ syncVersion: 0 }) as Record<string, unknown>
const loadEventsInRange = vi.fn()
const noteRows = [{ id: 'n1', title: 'Agenda', content_text: '' }]
const accounts = ref([
  { id: 'acme', email: 'me@acme.test', reconnect_needed_at: null as string | null },
  { id: 'studio', email: 'me@studio.test', reconnect_needed_at: null as string | null },
])

vi.mock('@vueuse/core', () => ({ useIntervalFn: vi.fn() }))
vi.mock('@shared/api/supabase', () => ({
  useDb: () => {
    const query = { select: () => query, eq: () => query, in: () => query, order: async () => ({ data: noteRows, error: null }) }
    return { from: () => query }
  },
}))
vi.mock('@shared/api/demo', () => ({ currentTime: () => new Date(), resolveAppPath: (path: string) => path }))
vi.mock('@entities/user', () => ({ useUserStore: () => ({ user: ref({ id: 'u1' }) }) }))
vi.mock('@entities/google-account', () => ({
  useGoogleCalendarStore: () => ({ accounts, accountsLoaded: ref(true), allEvents, get syncVersion() { return googleStore.syncVersion } }),
}))
vi.mock('@features/integrations/google-calendar', () => ({ useGoogleCalendar: () => ({ fetchConnectedAccounts: vi.fn() }) }))
vi.mock('@features/notes', () => ({ useNotes: () => ({ fetchNoteLinksForEvents: async () => [{ note_id: 'n1', calendar_event_id: 'copy' }] }) }))
vi.mock('@features/settings', () => ({
  useAccountNames: () => ({ nameOf: ({ id }: { id: string }) => (id === 'acme' ? 'Work' : '') }),
  usePriorities: () => ({ priorityOf: () => 'normal' }),
  useSettings: () => ({ getUserPreferences: vi.fn() }),
  useSettingsStore: () => ({ preferences: ref({ eventsColors: { acme: { lightColors: { main: 'blue' } } } }) }),
}))
vi.mock('@entities/calendar', async () => ({
  ...(await import('@entities/calendar/helpers/event-days')),
  ...(await import('@entities/calendar/helpers/day-plan')),
  ...(await import('@entities/calendar/helpers/filters')),
  ACCOUNT_COLORS: [{ lightColors: { main: 'one' } }, { lightColors: { main: 'two' } }],
  INTERNAL_CALENDAR_COLOR: { lightColors: { main: 'gray' } },
  mapCalendarEventRowToDisplay: (event: unknown) => event,
  toLocalDay: (date: Date) => date.toDateString(),
  useCalendar: () => ({ loadEventsInRange }),
  useCalendarFiltersStore: () => ({ hiddenSources }),
  useConflicts: () => ({ kept: ref(new Set()), load: vi.fn() }),
  useCalendarStore: () => ({ setViewRange: vi.fn() }),
  useEventLinks: () => ({ meetingLinkOf: () => ({ url: 'https://meet.test' }), originalLinkOf: () => 'https://google.test' }),
}))

const { useDay } = await import('../../app/widgets/dashboard/composables/useDay')

const event = (id: string, hour: number, over: Partial<CalendarEvent> = {}) =>
  ({
    id, title: id, start_at: new Date(2026, 11, 27, hour).toISOString(), end_at: new Date(2026, 11, 27, hour + 1).toISOString(), all_day: false,
    status: 'confirmed', is_internal: false, google_account_id: 'acme', response_status: 'accepted', ical_uid: null, ...over,
  }) as CalendarEvent

const openDay = async () => {
  const day = effectScope().run(() => useDay())!
  await day.load()
  await nextTick()
  return day
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  vi.clearAllMocks()
  hiddenSources.value = []
  accounts.value.forEach((account) => { account.reconnect_needed_at = null })
  allEvents.value = [
    event('call', 11, { ical_uid: 'x' }),
    event('copy', 11, { ical_uid: 'x', google_account_id: 'studio' }),
    event('own', 14, { is_internal: true, google_account_id: null }),
  ]
})

describe('useDay', () => {
  it('loads from Monday until a week ahead, so Sunday knows about Monday', async () => {
    await openDay()

    expect(loadEventsInRange).toHaveBeenCalledWith({ start: new Date(2026, 11, 21).toISOString(), end: new Date(2026, 12, 4).toISOString() })
  })

  it('shows one row for a meeting of two accounts, with both names and the notes of both', async () => {
    const day = await openDay()
    const [call] = day.day.value.events

    expect(day.day.value.events).toHaveLength(2)
    expect(day.accountsOf(call!)).toBe('Work, me@studio.test')
    expect(day.notesOf(call!).map(({ id }) => id)).toEqual(['n1'])

    await day.openNote(call!, noteRows[0] as never)
    expect(replace).toHaveBeenCalledWith({ query: { eventId: 'copy', eventNoteId: 'n1' } })
  })

  it('takes colors from the settings, then from the position of the account', async () => {
    allEvents.value = [event('a', 11), event('b', 12, { google_account_id: 'studio' }), event('c', 13, { is_internal: true, google_account_id: null })]
    const day = await openDay()

    expect(day.day.value.events.map(day.colorOf)).toEqual(['blue', 'two', 'gray'])
  })

  it('leaves out hidden calendars and says how many', async () => {
    hiddenSources.value = ['acme', 'studio']
    const day = await openDay()

    expect(day.day.value.events.map(({ event: { id } }) => id)).toEqual(['own'])
    expect(day.hiddenAccounts.value).toBe(2)
  })

  it('counts what needs the person: lost connections, conflicts and open invitations', async () => {
    accounts.value[1]!.reconnect_needed_at = '2026-12-26T00:00:00Z'
    allEvents.value = [event('a', 11), event('b', 11), event('c', 15, { response_status: 'needsAction' })]
    const day = await openDay()

    expect(day.needsYou.value).toBe(3)
    expect(day.disconnected.value).toEqual([{ id: 'studio', email: 'me@studio.test' }])
  })

  it('opens an event with an empty note', async () => {
    const day = await openDay()
    await day.addNoteTo(day.day.value.events[1]!)

    expect(replace).toHaveBeenCalledWith({ query: { eventId: 'own', eventNoteId: 'new' } })
  })
})
