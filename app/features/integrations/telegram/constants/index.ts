export const TELEGRAM_LEAD_MINUTES = [1, 5, 10, 15, 30, 60] as const

export const TELEGRAM_MAX_REMINDERS = 3

export const telegramLeadLabel = (minutes: number) => (minutes === 60 ? '1 hour' : `${minutes} min`)

export const TELEGRAM_MESSAGE_DETAILS = [
  { value: 'account_name', label: 'Account name' },
  { value: 'account_email', label: 'Account email' },
  { value: 'location', label: 'Location' },
  { value: 'meeting', label: 'Meeting link' },
  { value: 'organizer', label: 'Organizer' },
  { value: 'notes', label: 'Notes' },
] as const

export const TELEGRAM_NOTIFICATION_TYPES = [
  { value: 'event_created', label: 'New events' },
  { value: 'event_invited', label: 'Invitations' },
  { value: 'event_moved', label: 'Moved events' },
  { value: 'event_cancelled', label: 'Cancelled events' },
  { value: 'event_deleted', label: 'Deleted events' },
  { value: 'event_conflict', label: 'Events at the same time' },
  { value: 'account_connected', label: 'Account connected' },
  { value: 'account_disconnected', label: 'Account disconnected' },
  { value: 'account_reconnect', label: 'Broken connections' },
  { value: 'preferences_updated', label: 'Settings changed' },
] as const

export const TELEGRAM_STATUS_CHECK_MS = 5000

export const TELEGRAM_ERROR_MESSAGES: Record<string, string> = {
  demo_unavailable: 'Telegram is not available in the demo.',
  telegram_unavailable: 'Telegram is not answering right now. Try again in a minute.',
}

export const TELEGRAM_FALLBACK_ERROR = 'Something went wrong. Try again in a minute.'
