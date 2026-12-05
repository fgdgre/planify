import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { AppNotification } from '@shared/types/notification'

export const useNotificationsStore = defineStore('notifications', () => {
  const unreadCount = ref(0)
  const loaded = ref(false)
  const latest = ref<AppNotification | null>(null)

  const setUnreadCount = (count: number) => {
    unreadCount.value = Math.max(0, count)
    loaded.value = true
  }

  const decreaseUnread = (by: number) => {
    unreadCount.value = Math.max(0, unreadCount.value - by)
  }

  const receive = (notification: AppNotification) => {
    latest.value = notification
    if (!notification.read_at) unreadCount.value++
  }

  const reset = () => {
    unreadCount.value = 0
    loaded.value = false
    latest.value = null
  }

  return { unreadCount, loaded, latest, setUnreadCount, decreaseUnread, receive, reset }
})
