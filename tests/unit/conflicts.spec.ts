import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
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

const { conflictingIds, conflictAdvice } = await import('@entities/calendar/helpers/conflicts')
const { useConflicts } = await import('@entities/calendar/composables/conflicts')
const { mapCalendarEventRowToDisplay } = await import('@entities/calendar/helpers')
const { default: EventConflict } = await import('@entities/calendar/components/EventConflict.vue')

const at = (hour: number, minute = 0) => new Date(2098, 0, 6, hour, minute).toISOString()
const event = (id: string, from: string, to: string, over: Partial<CalendarEventDisplay> = {}): CalendarEventDisplay =>
  ({ id, meeting_key: id, title: id, start_at: from, end_at: to, all_day: false, source: 'google', answer: 'accepted', ...over })
const NOW = new Date(at(8))

const call = event('call', at(11), at(12))
const sync = event('sync', at(11, 30), at(12, 30))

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
