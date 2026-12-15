export const FEEDBACK_SECTION_ID = 'feedback'
export const FEEDBACK_MESSAGE_MAX = 2000
export const FEEDBACK_COUNTER_FROM = 200
export const FEEDBACK_DAILY_LIMIT_CODE = 'feedback_daily_limit'

export const FEEDBACK_KINDS = ['idea', 'problem', 'other'] as const
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]

export const FEEDBACK_KIND_OPTIONS: { value: FeedbackKind; label: string }[] = [
  { value: 'idea', label: 'Idea' },
  { value: 'problem', label: 'Problem' },
  { value: 'other', label: 'Other' },
]

export const FEEDBACK_PLACEHOLDERS: Record<FeedbackKind, string> = {
  idea: 'What would make Planify more useful for you?',
  problem: 'What went wrong, and what did you expect to happen?',
  other: 'Anything you want us to know.',
}

export type CheckInRating = 1 | 2 | 3

export const CHECK_IN_ANSWERS: { rating: CheckInRating; label: string }[] = [
  { rating: 3, label: 'Great' },
  { rating: 2, label: "It's OK" },
  { rating: 1, label: 'Not good' },
]

export const CHECK_IN_FOLLOW_UPS: Record<CheckInRating, string> = {
  3: 'Good to hear. What do you like most?',
  2: 'What would make it better?',
  1: 'Sorry about that. What gets in your way?',
}

export const FEEDBACK_ERRORS = {
  empty: 'Write a few words first.',
  tooLong: `Keep it under ${FEEDBACK_MESSAGE_MAX.toLocaleString('en-US')} characters.`,
  dailyLimit: 'You have sent several messages today. Please try again tomorrow.',
  signedOut: 'Sign in to send feedback.',
  failed: 'Could not send your message. Please try again.',
} as const

export type FeedbackEntry =
  | { source: 'settings'; kind: FeedbackKind; message: string; mayContact: boolean }
  | { source: 'check_in'; kind: 'check_in'; rating: CheckInRating; message?: string; page?: string }
  | { source: 'check_in'; kind: 'check_in_dismissed' }

export type FeedbackResult = { ok: true } | { ok: false; error: string }
