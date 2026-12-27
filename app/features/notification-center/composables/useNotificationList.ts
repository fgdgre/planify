import { useDb } from '@shared/api/supabase'
import { useToast } from '@shared/lib/toast'
import { useUserStore } from '@entities/user'
import { NOTIFICATIONS_PAGE_SIZE, useNotificationListStore } from '../stores/notification-list'
import { notificationsResponseSchema } from '../schemas/notification'
import { API } from '@shared/constants/api'
import { NOTIFICATION_KINDS, typesOf, type NotificationKind } from '../helpers/kinds'
import type { AppNotification } from '@shared/types/notification'

const NEEDS_LIMIT = 50

const sanitizeSearchTerm = (raw: string) =>
  raw.replace(/[,()*%]/g, ' ').replace(/\s+/g, ' ').trim()

export const useNotificationList = () => {
  const notificationListStore = useNotificationListStore()
  const userStore = useUserStore()
  const { user } = storeToRefs(userStore)

  const supabase = useDb()

  const userId = computed(() => user.value?.id)

  const loadAccounts = async (notifications: AppNotification[]) => {
    const ids = [...new Set(notifications.flatMap(({ calendar_event_id: id }) => id ?? []))]
    if (!ids.length) return

    const { data } = await supabase.from(API.TABLES.CALENDAR_EVENTS).select('id, google_account_id').in('id', ids)
    notificationListStore.addAccounts(Object.fromEntries((data ?? []).map((event) => [event.id, event.google_account_id])))
  }

  const loadNeeds = async () => {
    const [{ data: events }, { data: brokenAccounts }] = await Promise.all([
      supabase
        .from(API.TABLES.CALENDAR_EVENTS)
        .select('id')
        .eq('user_id', userId.value!)
        .eq('response_status', 'needsAction')
        .eq('status', 'confirmed')
        .gte('end_at', new Date().toISOString())
        .order('start_at')
        .range(0, NEEDS_LIMIT - 1),
      supabase.from(API.TABLES.GOOGLE_ACCOUNTS).select('email').eq('user_id', userId.value!).not('reconnect_needed_at', 'is', null),
    ])

    const recent = (type: string) => supabase
      .from(API.TABLES.NOTIFICATIONS)
      .select('*')
      .eq('user_id', userId.value!)
      .eq('type', type)
      .order('created_at', { ascending: false })

    const [invitations, reconnects] = await Promise.all([
      events?.length ? recent('event_invited').in('calendar_event_id', events.map(({ id }) => id)) : null,
      brokenAccounts?.length ? recent('account_reconnect').range(0, brokenAccounts.length - 1) : null,
    ])

    const needs = [...(reconnects?.data ?? []), ...(invitations?.data ?? [])]
    notificationListStore.setNeeds(needs)
    await loadAccounts(needs)
  }

  const loadCounts = async () => {
    const counts = await Promise.all(NOTIFICATION_KINDS.map(async (kind) => {
      const { count } = await supabase
        .from(API.TABLES.NOTIFICATIONS)
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId.value!)
        .in('type', typesOf(kind)!)
      return [kind, count ?? 0] as const
    }))
    notificationListStore.setCounts(Object.fromEntries(counts) as Record<NotificationKind, number>)
  }

  const fetchNotifications = async ({ reset = false }: { reset?: boolean } = {}) => {
    if (!userId.value) {
      useToast().showErrorToast({ title: 'Error', description: 'User not logged in' })
      return
    }
    if (notificationListStore.loading) return
    if (!reset && !notificationListStore.hasMore && notificationListStore.notifications.length > 0) return

    if (reset) notificationListStore.resetList()

    notificationListStore.setError(null)
    notificationListStore.setLoading(true)

    const page = notificationListStore.page
    const from = page * NOTIFICATIONS_PAGE_SIZE
    const to = from + NOTIFICATIONS_PAGE_SIZE - 1

    let query = supabase
      .from(API.TABLES.NOTIFICATIONS)
      .select('*', { count: 'exact' })
      .eq('user_id', userId.value)

    const term = sanitizeSearchTerm(notificationListStore.search)
    if (term) {
      query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%,author_name.ilike.%${term}%,author_email.ilike.%${term}%`)
    }

    const types = typesOf(notificationListStore.filter)
    if (types) query = query.in('type', types)

    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(from, to)

    notificationListStore.setLoading(false)

    if (error) {
      notificationListStore.setError(error.message)
      return
    }

    const parsed = notificationsResponseSchema.safeParse(data ?? [])

    if (!parsed.success) {
      notificationListStore.setError('Invalid notifications response')
      return
    }

    if (page === 0) {
      notificationListStore.setNotifications(parsed.data)
    } else {
      notificationListStore.appendNotifications(parsed.data)
    }
    await loadAccounts(parsed.data)
    notificationListStore.setTotal(count ?? parsed.data.length)
    notificationListStore.setPage(page + 1)
  }

  const loadMoreNotifications = async () => {
    if (notificationListStore.loading || !notificationListStore.hasMore) return
    await fetchNotifications()
  }

  const refreshNotifications = async () => {
    if (!userId.value) return fetchNotifications({ reset: true })
    await Promise.all([fetchNotifications({ reset: true }), loadNeeds(), loadCounts()])
  }

  return {
    fetchNotifications,
    loadMoreNotifications,
    refreshNotifications,
  }
}
