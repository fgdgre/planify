import { ERROR_NOTIFICATION_DURATION, SUCCESS_NOTIFICATION_DURATION } from '../constants/duration'
import type { Toast, ToastAction } from '../types'

export const useToastStore = defineStore('toast', () => {
  const toasts = ref<Toast[]>([])

  const showToast = (toast: Omit<Toast, 'id'>) => {
    const _toast: Toast = {
      id: self.crypto.randomUUID(),
      title: toast.title,
      description: toast.description,
      color: toast.color,
      icon: toast.icon,
      duration: toast.duration,
      showProgress: toast.showProgress,
      closable: toast.closable,
      date: toast.date,
      author: toast.author,
      email: toast.email,
      unread: toast.unread,
      clickable: toast.clickable,
      actions: toast.actions,
    }
    toasts.value.push(_toast)
  }

  const showSuccessToast = ({
    title,
    description,
    showProgress = true,
    icon,
    actions,
    duration = SUCCESS_NOTIFICATION_DURATION,
  }: {
    title: string
    description?: string
    showProgress?: boolean
    icon?: string
    actions?: ToastAction[]
    duration?: number
  }) => {
    showToast({ title, description, color: 'success', duration, showProgress, icon, actions })
  }

  const showErrorToast = ({
    title,
    description,
    showProgress = true,
    icon,
  }: {
    title: string
    description?: string
    showProgress?: boolean
    icon?: string
  }) => {
    showToast({ title, description, color: 'error', duration: ERROR_NOTIFICATION_DURATION, showProgress, icon })
  }

  const removeToast = (id: string) => {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  const clearToasts = () => {
    toasts.value = []
  }

  return {
    toasts,
    showToast,
    showSuccessToast,
    showErrorToast,
    removeToast,
    clearToasts,
  }
})
