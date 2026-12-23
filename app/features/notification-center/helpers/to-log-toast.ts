import type { Toast } from '@shared/lib/toast'
import type { ActivityLogEntry } from '@shared/types/notification'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

const ACTIONS: Record<string, { icon: string; label: string }> = {
  event_created: { icon: 'lucide:calendar-check', label: 'created an event' },
  event_updated: { icon: 'lucide:calendar-cog', label: 'updated an event' },
  event_deleted: { icon: 'lucide:calendar-x', label: 'deleted an event' },
  event_removed: { icon: 'lucide:calendar-x', label: 'removed a cancelled event' },
  event_restored: { icon: 'lucide:rotate-ccw', label: 'restored an event' },
  note_created: { icon: 'lucide:file-plus', label: 'created a note' },
  note_updated: { icon: 'lucide:file-pen', label: 'updated a note' },
  note_deleted: { icon: 'lucide:file-x', label: 'deleted a note' },
  note_restored: { icon: 'lucide:rotate-ccw', label: 'restored a note' },
  note_links_changed: { icon: 'lucide:link', label: 'changed the events of a note' },
  account_connected: { icon: 'lucide:link', label: 'connected an account' },
  account_disconnected: { icon: 'lucide:unlink', label: 'disconnected an account' },
  preferences_updated: { icon: 'lucide:settings', label: 'changed your settings' },
  notification_preferences_updated: { icon: 'lucide:bell', label: 'changed notification settings' },
  assistant_changes_allowed: { icon: 'lucide:bot', label: 'allowed this assistant to make changes' },
  assistant_changes_blocked: { icon: 'lucide:bot-off', label: 'stopped this assistant from making changes' },
}

const isRestorable = (entry: ActivityLogEntry) =>
  Boolean(entry.restorable_until && !entry.restored_at && Date.parse(entry.restorable_until) > Date.now())

export const toLogToast = (entry: ActivityLogEntry, restore?: (id: string) => void): Toast => {
  const action = ACTIONS[entry.action]
  const label = action ? `${entry.assistant_name ?? 'You'} ${action.label}` : 'Activity'

  return {
    id: entry.id,
    title: entry.title,
    description: [label, entry.details, entry.restored_at && 'Restored'].filter(Boolean).join(' · '),
    color: 'info',
    icon: action?.icon ?? 'lucide:history',
    closable: false,
    date: dateFormat.format(new Date(entry.created_at)),
    actions: restore && isRestorable(entry) ? [{ label: 'Restore', onClick: () => restore(entry.id) }] : undefined,
  }
}
