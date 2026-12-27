import { describe, expect, it, vi } from 'vitest'
import { computed, ref, useTemplateRef } from 'vue'
import { mount } from '@vue/test-utils'
import { defineStore, createPinia, setActivePinia, storeToRefs } from 'pinia'

vi.stubGlobal('ref', ref)
vi.stubGlobal('computed', computed)
vi.stubGlobal('useTemplateRef', useTemplateRef)
vi.stubGlobal('storeToRefs', storeToRefs)
vi.stubGlobal('defineStore', defineStore)
vi.mock('@entities/calendar/composables/calendar-filters', () => ({ useCalendarFilters: () => ({ matchingEvents: ref([]) }) }))
vi.mock('@entities/calendar/stores/calendar-filters', () => ({
  useCalendarFiltersStore: defineStore('calendar-filters', () => {
    const searchQuery = ref('dentist')
    return { searchQuery, setSearchQuery: vi.fn(), clearSearch: vi.fn() }
  }),
}))

const { default: CalendarSearch } = await import('@entities/calendar/components/CalendarSearch.vue')

describe('CalendarSearch', () => {
  it('says that only the shown days were searched', async () => {
    setActivePinia(createPinia())
    const SupaInput = { emits: ['focus'], template: '<input @focus="$emit(\'focus\')" />' }
    const search = mount(CalendarSearch, { global: { stubs: { SupaInput, SupaButton: true } } })
    await search.get('input').trigger('focus')

    expect(search.text()).toContain('No events match "dentist" in the days shown.')
  })
})
