import { storeToRefs } from 'pinia'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import type { AppNotification } from '@shared/types/notification'
import { useNotificationsStore } from '../stores/notifications'

let channel: RealtimeChannel | null = null
let subscribedUserId: string | null = null

export const useUnreadNotifications = () => {
  const supabase = useDb()
  const store = useNotificationsStore()
  const { unreadCount, loaded, latest } = storeToRefs(store)

  const refreshUnreadCount = async (userId: string) => {
    const { count, error } = await supabase
      .from(API.TABLES.NOTIFICATIONS)
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .is('read_at', null)

    if (error) return null
    store.setUnreadCount(count ?? 0)
    return unreadCount.value
  }

  const stop = async () => {
    if (channel) await supabase.removeChannel(channel)
    channel = null
    subscribedUserId = null
  }

  const start = async (userId: string) => {
    if (subscribedUserId === userId) return null
    await stop()
    subscribedUserId = userId

    channel = supabase
      .channel(API.CHANNELS.NOTIFICATIONS(userId))
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: API.TABLES.NOTIFICATIONS, filter: `user_id=eq.${userId}` },
        (payload) => store.receive(payload.new as AppNotification),
      )
      .subscribe()

    return refreshUnreadCount(userId)
  }

  const markAsRead = async (ids: string[]) => {
    if (!ids.length) return null
    const readAt = new Date().toISOString()

    const { data, error } = await supabase
      .from(API.TABLES.NOTIFICATIONS)
      .update({ read_at: readAt })
      .in('id', ids)
      .is('read_at', null)
      .select('id')

    if (error) return null
    store.decreaseUnread(data?.length ?? 0)
    return readAt
  }

  const markEventAsRead = async (eventId: string) => {
    if (loaded.value && unreadCount.value === 0) return null
    const readAt = new Date().toISOString()

    const { data, error } = await supabase
      .from(API.TABLES.NOTIFICATIONS)
      .update({ read_at: readAt })
      .eq('calendar_event_id', eventId)
      .is('read_at', null)
      .select('id')

    if (error) return null
    store.decreaseUnread(data?.length ?? 0)
    return readAt
  }

  const markAllAsRead = async (userId: string) => {
    const readAt = new Date().toISOString()

    const { error } = await supabase
      .from(API.TABLES.NOTIFICATIONS)
      .update({ read_at: readAt })
      .eq('user_id', userId)
      .is('read_at', null)

    if (error) return null
    store.setUnreadCount(0)
    return readAt
  }

  return { unreadCount, loaded, latest, start, stop, refreshUnreadCount, markAsRead, markEventAsRead, markAllAsRead }
}
