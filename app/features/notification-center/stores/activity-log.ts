import type { ActivityLogEntry } from '@shared/types/notification'

export const ACTIVITY_LOG_PAGE_SIZE = 20

export const useActivityLogStore = defineStore('activity-log', () => {
  const entries = ref<ActivityLogEntry[]>([])
  const loading = ref(false)
  const restoring = ref(false)
  const page = ref(0)
  const total = ref(0)
  const search = ref('')
  const error = ref<string | null>(null)

  const hasMore = computed(() => entries.value.length < total.value)

  const hasActiveSearch = computed(() => search.value.trim().length > 0)

  const setEntries = (data: ActivityLogEntry[]) => {
    entries.value = data
  }

  const appendEntries = (data: ActivityLogEntry[]) => {
    entries.value.push(...data)
  }

  const setError = (value: string | null) => {
    error.value = value
  }

  const setLoading = (value: boolean) => {
    loading.value = value
  }

  const setRestoring = (value: boolean) => {
    restoring.value = value
  }

  const setPage = (value: number) => {
    page.value = value
  }

  const setTotal = (value: number) => {
    total.value = value
  }

  const setSearch = (value: string) => {
    search.value = value
  }

  const resetList = () => {
    entries.value = []
    page.value = 0
    total.value = 0
  }

  const reset = () => {
    resetList()
    search.value = ''
    error.value = null
    loading.value = false
    restoring.value = false
  }

  return {
    entries,
    loading,
    restoring,
    page,
    total,
    search,
    error,
    hasMore,
    hasActiveSearch,
    setEntries,
    appendEntries,
    setError,
    setLoading,
    setRestoring,
    setPage,
    setTotal,
    setSearch,
    resetList,
    reset,
  }
})
