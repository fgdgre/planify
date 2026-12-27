import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { createPinia, defineStore, setActivePinia, storeToRefs } from 'pinia'
import { createFakeClient } from '@shared/api/demo/fake-client'
import { createSeed } from '@shared/api/demo/seed'

for (const [name, value] of Object.entries({ computed, defineStore, ref, shallowRef, storeToRefs, watch })) vi.stubGlobal(name, value)

let db = createFakeClient(createSeed(new Date()))
const userState = reactive({ user: { id: 'u1' } })
vi.mock('@shared/api/supabase', () => ({ useDb: () => db }))
vi.mock('@entities/user', () => ({ useUserStore: () => userState }))
vi.mock('@entities/google-account', () => ({ useGoogleCalendarStore: () => reactive({ accounts: [], syncVersion: 0 }) }))
vi.mock('@shared/lib/toast', () => ({ useToast: () => ({ showErrorToast: vi.fn() }) }))

const { useEventFilter } = await import('@entities/calendar/composables/event-filter')
const { useCalendarFiltersStore } = await import('@entities/calendar/stores/calendar-filters')
const { useCalendarStore } = await import('@entities/calendar/stores/calendar')

describe('filter over all events', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    db = createFakeClient(createSeed(new Date()))
    const day = 86_400_000
    useCalendarStore().setViewRange({ start: new Date(Date.now() - 8 * day).toISOString(), end: new Date(Date.now() + 8 * day).toISOString() })
  })

  it('without a filter nothing fades', async () => {
    const { find } = useEventFilter()
    await find()

    expect(useCalendarFiltersStore().isFiltering).toBe(false)
    expect(useCalendarFiltersStore().matchedIds).toBeNull()
  })

  it('remembers which events match', async () => {
    const store = useCalendarFiltersStore()
    store.setFilter({ account: 'internal' })
    await useEventFilter().find()

    expect(store.matchedIds!.size).toBe(4)
    expect(store.activeFilters).toEqual(['account'])
  })

  it('the list has matches of all days, not only the shown ones', async () => {
    const store = useCalendarFiltersStore()
    useCalendarStore().setViewRange({ start: '2030-01-01T00:00:00.000Z', end: '2030-01-08T00:00:00.000Z' })
    store.setAsList(true)
    store.setSearchQuery('standup')
    await useEventFilter().find()

    expect(store.matchedIds!.size).toBe(0)
    expect(store.found.length).toBe(5)
    expect(store.found[0]!.title).toBe('Acme standup')
  })

  it('removing the last filter shows everything again', async () => {
    const store = useCalendarFiltersStore()
    store.setFilter({ kind: 'cancelled' })
    await useEventFilter().find()
    store.clearFilters()
    await useEventFilter().find()

    expect(store.matchedIds).toBeNull()
    expect(store.asList).toBe(false)
  })
})
