export const NOTIFICATION_PREFERENCE_KEYS = [
  'event_created',
  'event_invited',
  'event_moved',
  'event_cancelled',
  'event_deleted',
  'account_connected',
  'account_disconnected',
  'account_reconnect',
  'preferences_updated',
] as const

export type NotificationPreferenceKey = (typeof NOTIFICATION_PREFERENCE_KEYS)[number]
