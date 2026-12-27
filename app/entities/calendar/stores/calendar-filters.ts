import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { useUserStore } from '@entities/user'
import { getSafeStorage } from '@shared/lib/safe-storage'
import type { CalendarEventDisplay, EventFilter, EventFilterOptions } from '../types'

const storageKey = (userId: string) => `planify:calendar-filters:${userId}`

const readHiddenSources = (userId: string): string[] => {
  try {
    const saved = JSON.parse(getSafeStorage()?.getItem(storageKey(userId)) ?? '[]')
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

export const useCalendarFiltersStore = defineStore('calendar-filters', () => {
  const userStore = useUserStore()

  const hiddenSources = ref<string[]>([])
  const searchQuery = ref('')
  const filter = ref<EventFilter>({})
  const asList = ref(false)
  const finding = ref(false)
  const matchedIds = shallowRef<Set<string> | null>(null)
  const found = shallowRef<CalendarEventDisplay[]>([])
  const options = shallowRef<EventFilterOptions | null>(null)

  const activeFilters = computed(() => (Object.keys(filter.value) as (keyof EventFilter)[]).filter((name) => filter.value[name]))
  const isFiltering = computed(() => searchQuery.value.trim().length > 0 || activeFilters.value.length > 0)

  const save = () => {
    const userId = userStore.user?.id
    if (!userId) return

    try {
      getSafeStorage()?.setItem(storageKey(userId), JSON.stringify(hiddenSources.value))
    } catch {
    }
  }

  const setSourceVisible = (id: string, visible: boolean) => {
    const rest = hiddenSources.value.filter((hidden) => hidden !== id)
    hiddenSources.value = visible ? rest : [...rest, id]
    save()
  }

  const toggleSource = (id: string) => {
    setSourceVisible(id, hiddenSources.value.includes(id))
  }

  const setGroupVisible = (ids: string[], visible: boolean) => {
    const rest = hiddenSources.value.filter((hidden) => !ids.includes(hidden))
    hiddenSources.value = visible ? rest : [...rest, ...ids]
    save()
  }

  const setSearchQuery = (query: string) => {
    searchQuery.value = query
  }

  const clearSearch = () => {
    searchQuery.value = ''
  }

  const setFilter = (change: Partial<EventFilter>) => {
    filter.value = { ...filter.value, ...change }
  }

  const setAsList = (value: boolean) => {
    asList.value = value
  }

  const setFinding = (value: boolean) => {
    finding.value = value
  }

  const setMatches = (ids: Set<string> | null) => {
    matchedIds.value = ids
    if (!ids) finding.value = false
  }

  const setFound = (events: CalendarEventDisplay[]) => {
    found.value = events
  }

  const setOptions = (value: EventFilterOptions) => {
    options.value = value
  }

  const clearFilters = () => {
    searchQuery.value = ''
    filter.value = {}
    asList.value = false
    found.value = []
    setMatches(null)
  }

  const reset = () => {
    hiddenSources.value = []
    options.value = null
    clearFilters()
  }

  watch(
    () => userStore.user?.id,
    (userId) => {
      hiddenSources.value = userId ? readHiddenSources(userId) : []
    },
    { immediate: true },
  )

  return {
    hiddenSources,
    searchQuery,
    filter,
    asList,
    finding,
    matchedIds,
    found,
    options,
    activeFilters,
    isFiltering,
    toggleSource,
    setSourceVisible,
    setGroupVisible,
    setSearchQuery,
    clearSearch,
    setFilter,
    setAsList,
    setFinding,
    setMatches,
    setFound,
    setOptions,
    clearFilters,
    reset,
  }
})
