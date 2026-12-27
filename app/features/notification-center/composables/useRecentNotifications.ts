import { useDb } from '@shared/api/supabase'
import { resolveAppPath } from '@shared/api/demo'
import { API } from '@shared/constants/api'
import { ROUTES } from '@shared/constants/routes'
import type { AppNotification } from '@shared/types/notification'
import { useUserStore } from '@entities/user'
import { useUnreadNotifications } from '@entities/notification'
import { notificationsResponseSchema } from '../schemas/notification'
import { opensEvent, toNotificationToast } from '../helpers/to-toast'

export const RECENT_NOTIFICATIONS_LIMIT = 3

export const useRecentNotifications = (limit = RECENT_NOTIFICATIONS_LIMIT) => {
  const supabase = useDb()
  const route = useRoute()
  const router = useRouter()
  const { user } = storeToRefs(useUserStore())
  const { latest, unreadCount, markAsRead } = useUnreadNotifications()

  const items = ref<AppNotification[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  const load = async () => {
    if (!user.value) return
    loading.value = true
    error.value = null

    const { data, error: queryError } = await supabase
      .from(API.TABLES.NOTIFICATIONS)
      .select('*')
      .eq('user_id', user.value.id)
      .order('created_at', { ascending: false })
      .range(0, limit - 1)

    loading.value = false

    if (queryError) {
      error.value = queryError.message
      return
    }

    const parsed = notificationsResponseSchema.safeParse(data ?? [])
    if (!parsed.success) {
      error.value = 'Invalid notifications response'
      return
    }

    items.value = parsed.data
  }

  watch(latest, (notification) => {
    if (!notification || items.value.some((item) => item.id === notification.id)) return
    items.value = [notification, ...items.value].slice(0, limit)
  })

  const open = async (id: string) => {
    const notification = items.value.find((item) => item.id === id)
    if (!notification) return

    if (!notification.read_at) {
      const readAt = await markAsRead([id])
      if (readAt) {
        items.value = items.value.map((item) => (item.id === id ? { ...item, read_at: readAt } : item))
      }
    }

    if (notification.type === 'account_reconnect') {
      await router.push(resolveAppPath(ROUTES.SETTINGS))
      return
    }

    if (opensEvent(notification)) {
      await router.replace({ query: { ...route.query, eventId: notification.calendar_event_id } })
    }
  }

  const toasts = computed(() => items.value.map(toNotificationToast))

  return { items, toasts, loading, error, unreadCount, load, open }
}
