import { useIntervalFn } from '@vueuse/core'
import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import type { AppNotification } from '@shared/types/notification'
import { useUserStore } from '@entities/user'
import { useUnreadNotifications } from '@entities/notification'
import { notificationsResponseSchema } from '../schemas/notification'
import { toChange } from '../helpers/to-change'
import { opensEvent } from '../helpers/to-toast'

export const RECENT_NOTIFICATIONS_LIMIT = 6

const SHOWN_ELSEWHERE = '(event_reminder,account_reconnect)'

export const useRecentNotifications = (limit = RECENT_NOTIFICATIONS_LIMIT) => {
  const supabase = useDb()
  const route = useRoute()
  const router = useRouter()
  const { user } = storeToRefs(useUserStore())
  const { latest, unreadCount, markAsRead, markAllAsRead } = useUnreadNotifications()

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
      .not('type', 'in', SHOWN_ELSEWHERE)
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
    if (!notification || SHOWN_ELSEWHERE.includes(notification.type) || items.value.some((item) => item.id === notification.id)) return
    items.value = [notification, ...items.value].slice(0, limit)
  })

  const setReadAt = (readAt: string | null, id?: string) => {
    if (!readAt) return
    items.value = items.value.map((item) => (item.read_at || (id && item.id !== id) ? item : { ...item, read_at: readAt }))
  }

  const read = async (id: string) => {
    if (items.value.some((item) => item.id === id && !item.read_at)) setReadAt(await markAsRead([id]), id)
  }

  const readAll = async () => {
    if (user.value) setReadAt(await markAllAsRead(user.value.id))
  }

  const open = async (id: string) => {
    const notification = items.value.find((item) => item.id === id)
    if (!notification) return

    await read(id)

    if (opensEvent(notification)) {
      await router.replace({ query: { ...route.query, eventId: notification.calendar_event_id } })
    }
  }

  const now = ref(new Date())
  useIntervalFn(() => {
    now.value = new Date()
  }, 60_000)

  const changes = computed(() => items.value.map((item) => toChange(item, now.value)))

  return { changes, loading, error, unreadCount, load, open, read, readAll }
}
