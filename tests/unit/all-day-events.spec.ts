import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, reactive, ref, useTemplateRef, watch } from 'vue'
import { setClock } from '@shared/lib/clock'
import { mount } from '@vue/test-utils'
import 'temporal-polyfill/global'

const rows = vi.hoisted(() => ({ range: [] as unknown[], linked: [] as unknown[] }))

const query = (data: () => unknown[]) => {
  const builder: Record<string, unknown> = {
    then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: data(), error: null }).then(resolve),
  }
  for (const method of ['select', 'eq', 'in', 'order']) builder[method] = () => builder
  return builder
}

vi.mock('@shared/api/supabase', () => ({
  useDb: () => ({
    from: (table: string) => query(() => (table === 'note_events' ? [{ calendar_event_id: 'e1' }] : rows.linked)),
  }),
}))
vi.mock('@entities/calendar/composables/event-context', async () => {
  const { ref: box } = await import('vue')
  return { useEventContext: () => ({ guests: box([]), overlaps: box([]), moved: box(null) }) }
})
vi.mock('@entities/calendar/composables/conflicts', () => ({ useConflicts: () => ({ loadOnce: async () => {} }) }))
vi.mock('@entities/google-account', () => ({
  useGoogleCalendarStore: () => ({ accounts: [] }),
  useGoogleAccounts: () => ({ fetchConnectedAccounts: async () => {} }),
}))
vi.mock('@entities/calendar', async () => ({
  ...(await import('@entities/calendar/helpers/event-days')),
  useCalendar: () => ({ fetchEventsForRange: async () => rows.range }),
}))

vi.useFakeTimers({ now: new Date('2026-12-20T10:00:00Z'), toFake: ['Date'] })
Object.entries({ computed, reactive, ref, useIntervalFn: () => {}, useTemplateRef, watch }).forEach(([name, value]) => vi.stubGlobal(name, value))

const { mapToScheduleXEvent } = await import('@entities/calendar/helpers')
const { endOf, isInRange, toAllDayPeriod, timeOnDay, toLocalDay, widenForAllDay } = await import('@entities/calendar/helpers/event-days')
const { default: EventDetailsPanel } = await import('@entities/calendar/components/EventDetailsPanel.vue')
const { notesForm } = await import('../../app/features/notes/composables/notes-form')
const { default: NotesItem } = await import('../../app/features/notes/components/NotesItem.vue')

const ZONES = ['Europe/Warsaw', 'UTC', 'America/New_York']

const event = (source: 'internal' | 'google', start: string, end: string) => ({
  id: 'e1', meeting_key: 'e1', title: 'Trip', start_at: start, end_at: end, all_day: true, source,
})

const gridDays = (item: ReturnType<typeof event>) => {
  const { start, end } = mapToScheduleXEvent(item)
  return [String(start), String(end)]
}

const detailsText = (item: ReturnType<typeof event>) =>
  mount(EventDetailsPanel, { props: { selectedEvent: item } }).get('[data-testid="event-when"]').text()

const GOOGLE_DAY = event('google', '2026-12-23T00:00:00+00:00', '2026-12-24T00:00:00+00:00')
const GOOGLE_TRIP = event('google', '2026-12-23T00:00:00+00:00', '2026-12-26T00:00:00+00:00')
const OWN_DAY = event('internal', '2026-12-23T00:00:00+00:00', '2026-12-23T12:00:00+00:00')
const OWN_TRIP = event('internal', '2026-12-23T00:00:00+00:00', '2026-12-25T12:00:00+00:00')
const OLD_OWN_DAY = event('internal', '2026-12-23T00:00:00+00:00', '2026-12-23T00:00:00+00:00')
const OLD_OWN_TRIP = event('internal', '2026-12-23T00:00:00+00:00', '2026-12-25T00:00:00+00:00')

const CASES = [
  { name: 'one day from Google', item: GOOGLE_DAY, last: '2026-12-23', text: 'Wednesday 23 December' },
  { name: 'three days from Google', item: GOOGLE_TRIP, last: '2026-12-25', text: 'Wednesday 23 December – Friday 25 December' },
  { name: 'one own day', item: OWN_DAY, last: '2026-12-23', text: 'Wednesday 23 December' },
  { name: 'three own days', item: OWN_TRIP, last: '2026-12-25', text: 'Wednesday 23 December – Friday 25 December' },
  { name: 'one own day saved before the fix', item: OLD_OWN_DAY, last: '2026-12-23', text: 'Wednesday 23 December' },
  { name: 'three own days saved before the fix', item: OLD_OWN_TRIP, last: '2026-12-25', text: 'Wednesday 23 December – Friday 25 December' },
]

describe.each(ZONES)('all-day events in %s', (zone) => {
  beforeEach(() => {
    vi.stubEnv('TZ', zone)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each(CASES)('puts $name on its days in the grid', ({ item, last }) => {
    expect(gridDays(item)).toEqual(['2026-12-23', last])
  })

  it.each(CASES)('names the days of $name in the details', ({ item, text }) => {
    expect(detailsText(item)).toBe(text)
  })

  it('reads an own event saved at local midnight as the local day', () => {
    const start = new Date(2026, 11, 23).toISOString()
    const item = event('internal', start, start)

    expect(gridDays(item)).toEqual(['2026-12-23', '2026-12-23'])
    expect(detailsText(item)).toBe('Wednesday 23 December')
  })

  it('offers an all-day event for a note on each of its days only', async () => {
    rows.range = [GOOGLE_TRIP]
    const form = notesForm()
    const offeredOn = async (day: number) => {
      await form.initEventLinking(new Date(2026, 11, day))
      return form.eventsForSelectedDate.value.length
    }

    expect([await offeredOn(22), await offeredOn(23), await offeredOn(25), await offeredOn(26)]).toEqual([0, 1, 1, 0])
  })

  it('offers a timed event for a note on its local day', async () => {
    rows.range = [{ ...OWN_DAY, all_day: false, start_at: new Date(2026, 11, 23, 0, 30).toISOString() }]
    const form = notesForm()
    await form.initEventLinking(new Date(2026, 11, 23))
    expect(form.eventsForSelectedDate.value).toHaveLength(1)
  })

  it('shows the day without a time on the card of a linked note', () => {
    const item = { id: 'n1', title: 'Plan', content: '', updated_at: '', event_title: 'Trip', event_start_at: GOOGLE_DAY.start_at, event_all_day: true, event_count: 1 }
    const card = mount(NotesItem, { props: { item: item as never }, global: { stubs: { SupaDropdown: true, SupaRichText: true } } })

    expect(card.text()).toContain('23 Dec')
    expect(card.text()).not.toMatch(/\d:\d\d/)
  })
})

describe.each(ZONES)('stored days in %s', (zone) => {
  beforeEach(() => {
    vi.stubEnv('TZ', zone)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('keeps the picked days when an own event is saved', () => {
    const period = toAllDayPeriod(toLocalDay(new Date(2026, 11, 23, 0, 30)), toLocalDay(new Date(2026, 11, 25, 23, 30)))

    expect(period).toEqual({ start_at: '2026-12-23T00:00:00.000Z', end_at: '2026-12-25T12:00:00.000Z' })
    expect(gridDays(event('internal', period.start_at, period.end_at))).toEqual(['2026-12-23', '2026-12-25'])
  })

  it('counts an all-day event as over only after its last local day', () => {
    expect(endOf(GOOGLE_DAY)).toEqual(new Date(2026, 11, 24))
    expect(endOf(OWN_DAY)).toEqual(new Date(2026, 11, 24))
  })

  it('loads all-day events on the first and the last day of a week, and none from the days around it', () => {
    const week = { start: new Date(2026, 11, 21).toISOString(), end: new Date(2026, 11, 27, 23, 59, 59).toISOString() }
    const fetched = widenForAllDay(week)
    const onDay = (day: string, next: string) => [
      event('google', `${day}T00:00:00+00:00`, `${next}T00:00:00+00:00`),
      event('internal', `${day}T00:00:00+00:00`, `${day}T12:00:00+00:00`),
    ]
    const loaded = (item: ReturnType<typeof event>) =>
      Date.parse(item.start_at) <= Date.parse(fetched.end) && Date.parse(item.end_at) >= Date.parse(fetched.start) && isInRange(item, week)

    expect([...onDay('2026-12-21', '2026-12-22'), ...onDay('2026-12-27', '2026-12-28')].map(loaded)).toEqual([true, true, true, true])
    expect([...onDay('2026-12-20', '2026-12-21'), ...onDay('2026-12-28', '2026-12-29')].map(loaded)).toEqual([false, false, false, false])
  })

  it('keeps timed events limited to the asked range', () => {
    const week = { start: new Date(2026, 11, 21).toISOString(), end: new Date(2026, 11, 28).toISOString() }
    const timed = (day: number) => ({
      ...event('google', new Date(2026, 11, day, 10).toISOString(), new Date(2026, 11, day, 11).toISOString()), all_day: false,
    })

    expect([20, 21, 27, 28].map((day) => isInRange(timed(day), week))).toEqual([false, true, true, false])
  })

  it('shows an event in every week it touches', () => {
    const week = (day: number) => ({ start: new Date(2026, 11, day).toISOString(), end: new Date(2026, 11, day + 7).toISOString() })
    const vacation = event('google', '2026-12-24T00:00:00+00:00', '2027-01-06T00:00:00+00:00')
    const nightCall = { ...event('google', new Date(2026, 11, 27, 23).toISOString(), new Date(2026, 11, 28, 1).toISOString()), all_day: false }
    const endsAtMidnight = { ...event('google', new Date(2026, 11, 27, 23).toISOString(), new Date(2026, 11, 28).toISOString()), all_day: false }

    expect([14, 21, 28].map((day) => isInRange(vacation, week(day)))).toEqual([false, true, true])
    expect([14, 21, 28].map((day) => isInRange(nightCall, week(day)))).toEqual([false, true, true])
    expect([21, 28].map((day) => isInRange(endsAtMidnight, week(day)))).toEqual([true, false])
  })

  it('keeps an event without a length on its day', () => {
    const at = new Date(2026, 11, 21).toISOString()
    expect(isInRange({ ...event('google', at, at), all_day: false }, { start: at, end: new Date(2026, 11, 28).toISOString() })).toBe(true)
  })

  it('says when an event runs on a given day', () => {
    const day = new Date(2026, 11, 22)
    const timed = (from: [number, number], to: [number, number]) =>
      ({ ...event('google', new Date(2026, 11, ...from).toISOString(), new Date(2026, 11, ...to).toISOString()), all_day: false })

    expect(timeOnDay(timed([22, 9], [22, 10]), day)).toBe('09:00')
    expect(timeOnDay(timed([22, 22], [23, 6]), day)).toBe('22:00')
    expect(timeOnDay(timed([21, 22], [22, 6]), day)).toBe('Until 06:00')
    expect(timeOnDay(timed([21, 22], [23, 6]), day)).toBe('All day')
    expect(timeOnDay(GOOGLE_TRIP, day)).toBe('All day')

    setClock('12h')
    expect(timeOnDay(timed([22, 16], [22, 17]), day)).toBe('4:00 PM')
    expect(timeOnDay(timed([21, 22], [22, 6]), day)).toBe('Until 6:00 AM')
  })
})
