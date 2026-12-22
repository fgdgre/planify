export const TELEGRAM_LEAD_MINUTES = [5, 10, 15, 30, 60] as const

export const TELEGRAM_MAX_REMINDERS = 3

export const telegramLeadLabel = (minutes: number) => (minutes === 60 ? '1 hour' : `${minutes} min`)

export const TELEGRAM_MESSAGE_DETAILS = [
  { value: 'location', label: 'Location' },
  { value: 'meeting', label: 'Meeting link' },
  { value: 'organizer', label: 'Organizer' },
  { value: 'notes', label: 'Notes' },
] as const

export const TELEGRAM_STATUS_CHECK_MS = 5000

export const TELEGRAM_ERROR_MESSAGES: Record<string, string> = {
  demo_unavailable: 'Telegram is not available in the demo.',
  telegram_unavailable: 'Telegram is not answering right now. Try again in a minute.',
}

export const TELEGRAM_FALLBACK_ERROR = 'Something went wrong. Try again in a minute.'
