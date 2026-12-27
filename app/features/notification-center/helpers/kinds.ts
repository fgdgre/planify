const TYPES = {
  invitations: ['event_invited', 'event_created'],
  changes: ['event_moved', 'event_cancelled', 'event_deleted'],
  accounts: ['account_connected', 'account_disconnected', 'account_reconnect', 'preferences_updated'],
}

export type NotificationKind = keyof typeof TYPES
export type NotificationFilter = 'all' | 'needs' | NotificationKind

export const NOTIFICATION_KINDS = Object.keys(TYPES) as NotificationKind[]

export const typesOf = (filter: NotificationFilter) => (filter in TYPES ? TYPES[filter as NotificationKind] : null)
