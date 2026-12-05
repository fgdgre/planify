import type { Toast } from '@shared/lib/toast'
import type { ActivityLogEntry } from '@shared/types/notification'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

const ACTIONS: Record<string, { icon: string; label: string }> = {
  event_created: { icon: 'lucide:calendar-check', label: 'You created an event' },
  event_updated: { icon: 'lucide:calendar-cog', label: 'You updated an event' },
  event_deleted: { icon: 'lucide:calendar-x', label: 'You deleted an event' },
  note_created: { icon: 'lucide:file-plus', label: 'You created a note' },
  note_updated: { icon: 'lucide:file-pen', label: 'You updated a note' },
  note_deleted: { icon: 'lucide:file-x', label: 'You deleted a note' },
  account_connected: { icon: 'lucide:link', label: 'You connected an account' },
  account_disconnected: { icon: 'lucide:unlink', label: 'You disconnected an account' },
  preferences_updated: { icon: 'lucide:settings', label: 'You changed your settings' },
  notification_preferences_updated: { icon: 'lucide:bell', label: 'You changed notification settings' },
}

const FALLBACK = { icon: 'lucide:history', label: 'Activity' }

export const toLogToast = (entry: ActivityLogEntry): Toast => {
  const action = ACTIONS[entry.action] ?? FALLBACK

  return {
    id: entry.id,
    title: entry.title,
    description: [action.label, entry.details].filter(Boolean).join(' · '),
    color: 'info',
    icon: action.icon,
    closable: false,
    date: dateFormat.format(new Date(entry.created_at)),
  }
}
