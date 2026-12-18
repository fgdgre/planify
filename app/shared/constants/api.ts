export const API = {
  TABLES: {
    CALENDAR_EVENTS: 'calendar_events',
    GOOGLE_ACCOUNTS: 'google_accounts',
    NOTES: 'notes',
    NOTE_EVENTS: 'note_events',
    NOTIFICATIONS: 'notifications',
    NOTIFICATION_PREFERENCES: 'notification_preferences',
    ACTIVITY_LOG: 'activity_log',
    SETTINGS: 'settings',
    FEEDBACK: 'feedback',
  },
  RPC: {
    FEEDBACK_CHECK_IN_DUE: 'feedback_check_in_due',
  },
  FUNCTIONS: {
    GOOGLE_OAUTH_START: 'google-oauth-start',
    GOOGLE_OAUTH_COMPLETE: 'google-oauth-complete',
    GOOGLE_LIST_CALENDARS: 'google-list-calendars',
    GOOGLE_SYNC_EVENTS: 'google-sync-events',
    TELEGRAM_LINK: 'telegram-link',
  },
  CHANNELS: {
    NOTIFICATIONS: (userId: string) => `notifications:${userId}`,
  },
} as const

export type ApiTable = (typeof API.TABLES)[keyof typeof API.TABLES]
export type ApiFunction = (typeof API.FUNCTIONS)[keyof typeof API.FUNCTIONS]
