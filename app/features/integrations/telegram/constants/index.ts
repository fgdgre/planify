export const TELEGRAM_LEAD_MINUTES = [5, 10, 15, 30, 60] as const

export type TelegramLeadMinutes = (typeof TELEGRAM_LEAD_MINUTES)[number]

export const TELEGRAM_LEAD_OPTIONS = TELEGRAM_LEAD_MINUTES.map((minutes) => ({
  value: String(minutes),
  label: minutes === 60 ? '1 hour before' : `${minutes} minutes before`,
}))

export const TELEGRAM_STATUS_CHECK_MS = 5000

export const TELEGRAM_ERROR_MESSAGES: Record<string, string> = {
  demo_unavailable: 'Telegram cannot be connected in the demo.',
  telegram_unavailable: 'Telegram is not answering right now. Try again in a minute.',
}

export const TELEGRAM_FALLBACK_ERROR = 'Something went wrong. Try again in a minute.'
