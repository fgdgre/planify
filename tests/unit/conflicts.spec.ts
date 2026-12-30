import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeClient } from '@shared/api/demo/fake-client'
import { createSeed } from '@shared/api/demo/seed'
import { pairKeyOf } from '@shared/lib/conflict-key'
import SupaChoices from '@shared/ui/segmented/SupaChoices.vue'
import type { CalendarEventDisplay } from '@entities/calendar'

for (const [name, value] of Object.entries({ computed, reactive, ref, shallowRef, watch })) vi.stubGlobal(name, value)
let db = createFakeClient(createSeed(new Date()))
vi.mock('@shared/api/supabase', () => ({ useDb: () => db }))
vi.mock('@shared/lib/toast', () => ({ useToast: () => ({ showErrorToast: vi.fn() }) }))
vi.mock('@entities/google-account', () => ({ useGoogleCalendarStore: () => ({ accounts: [] }) }))

const { belongsTogether, conflictingIds, conflictAdvice } = await import('@entities/calendar/helpers/conflicts')
const { useConflicts } = await import('@entities/calendar/composables/conflicts')
const { mapCalendarEventRowToDisplay } = await import('@entities/calendar/helpers')
const { default: EventFormOverlap } = await import('../../app/widgets/calendar/components/EventFormOverlap.vue')
const { default: EventConflict } = await import('@entities/calendar/components/EventConflict.vue')

const at = (hour: number, minute = 0) => new Date(2098, 0, 6, hour, minute).toISOString()
const event = (id: string, from: string, to: string, over: Partial<CalendarEventDisplay> = {}): CalendarEventDisplay =>
  ({ id, meeting_key: id, title: id, start_at: from, end_at: to, all_day: false, source: 'google', answer: 'accepted', ...over })
const NOW = new Date(at(8))

const call = event('call', at(11), at(12))
const sync = event('sync', at(11, 30), at(12, 30))

vi.mock('@entities/calendar', async () => ({
  ...(await import('@entities/calendar/composables/conflicts')),
  ...(await import('@entities/calendar/composables/overlaps')),
}))

describe('events at the same time', () => {
  const ids = (events: CalendarEventDisplay[], kept: string[] = [], now = NOW) => [...conflictingIds(events, new Set(kept), now)].sort()

  it('marks both events of a pair, and only while they can still clash', () => {
    expect(ids([call, sync, event('later', at(12, 30), at(13))])).toEqual(['call', 'sync'])
    expect(ids([event('long', at(9), at(18)), event('short', at(10), at(11)), event('last', at(17), at(19))])).toEqual(['last', 'long', 'short'])
    expect(ids([call, sync], [], new Date(at(12)))).toEqual([])
  })

  it('leaves out whole days, cancelled and declined events, copies and kept pairs', () => {
    expect(ids([call, { ...sync, all_day: true }])).toEqual([])
    expect(ids([call, { ...sync, cancelled: true }])).toEqual([])
    expect(ids([call, { ...sync, declined: true }])).toEqual([])
    expect(ids([call, { ...sync, meeting_key: 'call' }])).toEqual([])
    expect(ids([call, sync], [pairKeyOf('sync', 'call')])).toEqual([])
  })

  it('an opened event keeps its clash and its copy in sight', () => {
    const conflicts = conflictingIds([call, sync], new Set(), NOW)
    expect(belongsTogether(call, sync, conflicts)).toBe(true)
    expect(belongsTogether(call, sync, new Set())).toBe(false)
    expect(belongsTogether(call, { ...call, id: 'copy' }, new Set())).toBe(true)
    expect(belongsTogether(call, event('call-next', at(11), at(12), { meeting_key: 'call', start_at: at(15), end_at: at(16) }), new Set())).toBe(false)
  })

  it('says which one to keep, or that the person has to choose', () => {
    expect(conflictAdvice({ priority: 'high', otherPriority: 'normal', other: sync })).toBe('This event has the higher priority.')
    expect(conflictAdvice({ priority: 'low', otherPriority: 'normal', other: { ...sync, title: 'Sync', answer: 'tentative' } })).toBe('You said maybe to “Sync”. It has the higher priority.')
    expect(conflictAdvice({ priority: 'normal', otherPriority: 'normal', other: { ...sync, title: 'Sync', answer: 'needsAction' } })).toBe('“Sync” still waits for your answer. Both have the same priority.')
  })
})

describe('deciding about a pair', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    db = createFakeClient(createSeed(new Date()))
  })

  const shown = async (title: string) => mapCalendarEventRowToDisplay((await db.from('calendar_events').select('*').eq('title', title)).data![0]!)

  it('keeps both, remembers it and takes it back', async () => {
    const { keepBoth, load, isKept } = useConflicts()
    const [one, two] = [await shown('Client call'), await shown('Design sync')]

    expect(await keepBoth(one, two, true)).toBe(true)
    expect(isKept(one, two)).toBe(true)
    setActivePinia(createPinia())
    const later = useConflicts()
    await later.load()
    expect(later.isKept(two, one)).toBe(true)
    await keepBoth(one, two, false)
    await load()
    expect(isKept(one, two)).toBe(false)
  })

  it('makes one event matter more by changing as little as possible', async () => {
    const { prefer } = useConflicts()
    const priorities = async () => [(await shown('Client call')).priority, (await shown('Design sync')).priority]
    const [one, two] = [await shown('Client call'), await shown('Design sync')]

    await prefer(two, one, 'high')
    expect(await priorities()).toEqual(['normal', 'high'])
    await prefer(one, two, 'normal')
    expect(await priorities()).toEqual(['high', 'high'])
  })
})

describe('the box in the event panel', () => {
  const show = (props = {}) =>
    mount(EventConflict, {
      props: { event: call, other: { ...sync, html_link: 'https://www.google.com/calendar/event?eid=1' }, minutes: 30, priority: 'normal', otherPriority: 'normal', isKept: false, ...props },
      global: { components: { SupaChoices, SupaButton: { props: ['testId'], template: '<button :data-testid="testId"><slot /></button>' } }, stubs: { SupaIcon: true } },
    })

  it('asks which one matters more, and shows the one that does', async () => {
    const box = show()
    expect(box.text()).toContain('Both have the same priority.')
    expect(box.findAll('[aria-pressed="true"]')).toHaveLength(0)
    await box.get('[data-testid="conflict-other"]').trigger('click')
    expect(box.emitted('prefer')).toEqual([['other']])

    const decided = show({ priority: 'high' })
    expect(decided.get('[data-testid="conflict-this"]').attributes('aria-pressed')).toBe('true')
    await decided.get('[data-testid="conflict-this"]').trigger('click')
    expect(decided.emitted('prefer')).toBeUndefined()
  })

  it('leads to the event that has to go in Google', () => {
    expect(show({ priority: 'high' }).get('[data-testid="conflict-answer"]').attributes('href')).toContain('eid=1')
    expect(show({ otherPriority: 'high' }).find('[data-testid="conflict-answer"]').exists()).toBe(false)
  })

  it('becomes one quiet line when both are kept', async () => {
    const box = show()
    await box.get('[data-testid="conflict-keep"]').trigger('click')
    expect(box.emitted('keep')).toEqual([[true]])

    const kept = show({ isKept: true })
    expect(kept.text()).toContain('You keep both')
    expect(kept.find('[data-testid="conflict-this"]').exists()).toBe(false)
    await kept.get('[data-testid="conflict-undo"]').trigger('click')
    expect(kept.emitted('keep')).toEqual([[false]])
  })
})

describe('the warning in the event form', () => {
  const day = new Date()
  day.setDate(day.getDate() + 60)
  const form = (over = {}) => ({ date: { start: day, end: day }, all_day: false, startTime: '10:00', endTime: '11:00', repeat: null, ...over })
  const time = (hour: number, minute = 0) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute).toISOString()

  beforeEach(async () => {
    setActivePinia(createPinia())
    db = createFakeClient(createSeed(new Date()))
    await db.from('calendar_events').insert([
      { id: 'saved', title: 'Budget call', start_at: time(10, 30), end_at: time(11, 30), user_id: 'u', is_internal: true },
      { id: 'other', title: 'Lunch', start_at: time(12), end_at: time(13), user_id: 'u', is_internal: true },
    ])
  })

  const show = async (over = {}, event: CalendarEventDisplay | null = null) => {
    const warning = mount(EventFormOverlap, { props: { form: form(over) as never, event }, global: { stubs: { SupaIcon: true, SupaButton: { props: ['testId'], template: '<button :data-testid="testId"><slot /></button>' } } } })
    const settle = () => vi.waitFor(async () => { await flushPromises(); expect(warning.vm.isReady).toBe(true) })
    await settle()
    return { warning, settle }
  }

  it('names what the chosen time overlaps, and follows the time', async () => {
    const { warning, settle } = await show()
    expect(warning.text()).toBe('Overlaps Budget call by 30 minMove to 13:00–14:00, it is free')

    await warning.setProps({ form: form({ startTime: '12:15', endTime: '13:15' }) as never })
    await settle()
    expect(warning.get('[data-testid="event-form-overlap"]').text()).toBe('Overlaps Lunch by 45 min')
    await warning.setProps({ form: form({ startTime: '10:00', endTime: '13:00', repeat: 'RRULE:FREQ=DAILY' }) as never })
    await settle()
    expect(warning.get('[data-testid="event-form-overlap"]').text()).toBe('Overlaps Budget call by 60 min and Lunch by 60 min on the first date')
  })

  it('offers the next free time of that day', async () => {
    const { warning, settle } = await show({ startTime: '11:00', endTime: '12:00' })
    const button = warning.get('[data-testid="event-form-free"]')
    expect(button.text()).toBe('Move to 13:00–14:00, it is free')
    await button.trigger('click')
    expect(warning.emitted('move')).toEqual([[{ start: new Date(time(13)), end: new Date(time(14)) }]])

    await warning.setProps({ form: form({ startTime: '11:00', endTime: '11:30' }) as never })
    await settle()
    expect(warning.get('[data-testid="event-form-free"]').text()).toBe('Move to 11:30–12:00, it is free')
    await warning.setProps({ form: form({ startTime: '10:00', endTime: '20:00' }) as never })
    await settle()
    expect(warning.find('[data-testid="event-form-free"]').exists()).toBe(false)
  })

  it('is quiet for free time, whole days and the event itself', async () => {
    expect((await show({ startTime: '08:00', endTime: '09:00' })).warning.text()).toBe('')
    expect((await show({ all_day: true })).warning.text()).toBe('')
    expect((await show({ endTime: '' })).warning.text()).toBe('')
    expect((await show({}, event('saved', time(10, 30), time(11, 30)))).warning.text()).toBe('')
  })
})
