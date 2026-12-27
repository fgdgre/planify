import type { AppNotification } from '@shared/types/notification'

export const NOTIFICATIONS_PAGE_SIZE = 20

export interface NotificationFilter {
  type?: string
  status?: 'unread' | 'needs'
}

export const useNotificationListStore = defineStore('notification-list', () => {
  const notifications = ref<AppNotification[]>([])
  const loading = ref(false)
  const page = ref(0)
  const total = ref(0)
  const search = ref('')
  const error = ref<string | null>(null)
  const filter = ref<NotificationFilter>({})
  const needs = ref<AppNotification[]>([])
  const accounts = ref<Record<string, string | null>>({})

  const isNeeded = (id: string) => needs.value.some((needed) => needed.id === id)
  const isFiltering = computed(() => Boolean(search.value.trim() || filter.value.type || filter.value.status))
  const accountOf = ({ calendar_event_id: eventId }: AppNotification) => (eventId ? accounts.value[eventId] : undefined)

  const hasMore = computed(() => notifications.value.length < total.value)

  const setNotifications = (data: AppNotification[]) => {
    notifications.value = data
  }

  const appendNotifications = (data: AppNotification[]) => {
    notifications.value.push(...data)
  }

  const addNotification = (notification: AppNotification) => {
    if (notifications.value.some((n) => n.id === notification.id)) return
    const { type, status } = filter.value
    if (search.value.trim() || status === 'needs' || (type && type !== notification.type)) return
    notifications.value.unshift(notification)
    total.value += 1
  }

  const setReadAt = (ids: string[] | 'all', readAt: string) => {
    const all = [...notifications.value, ...needs.value]
    all.forEach((notification) => {
      if (notification.read_at) return
      if (ids === 'all' || ids.includes(notification.id)) notification.read_at = readAt
    })
  }

  const setFilter = (change: NotificationFilter) => {
    filter.value = { ...filter.value, ...change }
  }

  const setNeeds = (data: AppNotification[]) => {
    needs.value = data
  }

  const addAccounts = (value: Record<string, string | null>) => {
    accounts.value = { ...accounts.value, ...value }
  }

  const setError = (value: string | null) => {
    error.value = value
  }

  const setLoading = (value: boolean) => {
    loading.value = value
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
    notifications.value = []
    page.value = 0
    total.value = 0
  }

  const reset = () => {
    resetList()
    search.value = ''
    filter.value = {}
    needs.value = []
    accounts.value = {}
    error.value = null
    loading.value = false
  }

  return {
    notifications,
    loading,
    page,
    total,
    search,
    error,
    filter,
    needs,
    isNeeded,
    isFiltering,
    accountOf,
    hasMore,
    setFilter,
    setNeeds,
    addAccounts,
    setNotifications,
    appendNotifications,
    addNotification,
    setReadAt,
    setError,
    setLoading,
    setPage,
    setTotal,
    setSearch,
    resetList,
    reset,
  }
})
