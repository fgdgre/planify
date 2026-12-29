export const NOTIFICATION_PREFERENCE_KEYS = [
  'event_created',
  'event_invited',
  'event_moved',
  'event_cancelled',
  'event_deleted',
  'event_conflict',
  'account_connected',
  'account_disconnected',
  'account_reconnect',
  'preferences_updated',
] as const

export type NotificationPreferenceKey = (typeof NOTIFICATION_PREFERENCE_KEYS)[number]

export type NotificationGroup = 'events' | 'accounts' | 'settings'

export const NOTIFICATION_GROUPS: { value: NotificationGroup; label: string }[] = [
  { value: 'events', label: 'Events' },
  { value: 'accounts', label: 'Google accounts' },
  { value: 'settings', label: 'Settings' },
]

export const NOTIFICATION_TYPES: { key: NotificationPreferenceKey; group: NotificationGroup; label: string; hint: string }[] = [
  { key: 'event_created', group: 'events', label: 'New events', hint: 'Added to your calendars, also by you.' },
  { key: 'event_invited', group: 'events', label: 'Invitations', hint: 'Organized by someone else.' },
  { key: 'event_moved', group: 'events', label: 'Moved events', hint: 'Someone else changed the time.' },
  { key: 'event_cancelled', group: 'events', label: 'Cancelled events', hint: 'Removed by their organizer.' },
  { key: 'event_deleted', group: 'events', label: 'Deleted events', hint: 'Deleted in Planify.' },
  { key: 'event_conflict', group: 'events', label: 'Events at the same time', hint: 'Two events overlap and none is declined.' },
  { key: 'account_connected', group: 'accounts', label: 'Account connected', hint: 'Added to Planify.' },
  { key: 'account_disconnected', group: 'accounts', label: 'Account disconnected', hint: 'Removed from Planify.' },
  { key: 'account_reconnect', group: 'accounts', label: 'Broken connections', hint: 'Planify can no longer read it.' },
  { key: 'preferences_updated', group: 'settings', label: 'Settings changed', hint: 'Colors and other preferences.' },
]
