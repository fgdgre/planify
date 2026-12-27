import { useCalendarStore } from '../stores/calendar'
import { useCalendarFiltersStore } from '../stores/calendar-filters'
import { isEventVisible } from '../helpers/filters'
import type { CalendarEventDisplay } from '../types'

export const useCalendarFilters = () => {
  const { events } = storeToRefs(useCalendarStore())
  const { hiddenSources, matchedIds, found } = storeToRefs(useCalendarFiltersStore())

  const isSearching = computed(() => matchedIds.value !== null)

  const visibleEvents = computed(() => events.value.filter((event) => isEventVisible(event, hiddenSources.value)))

  const matchesSearch = (event: CalendarEventDisplay) => matchedIds.value?.has(event.id) ?? false

  const matchingEvents = computed(() => visibleEvents.value.filter(matchesSearch))

  const foundEvents = computed(() => found.value.filter((event) => isEventVisible(event, hiddenSources.value)))

  return { isSearching, visibleEvents, matchingEvents, foundEvents, matchesSearch }
}
