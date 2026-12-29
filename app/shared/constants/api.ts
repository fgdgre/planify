export const API = {
  TABLES: {
    CALENDAR_EVENTS: 'calendar_events',
    GOOGLE_ACCOUNTS: 'google_accounts',
    EVENT_GUESTS: 'event_guests',
    EVENT_CONFLICTS: 'event_conflicts',
    NOTES: 'notes',
    NOTE_EVENTS: 'note_events',
    EVENT_TEMPLATES: 'event_templates',
    NOTIFICATIONS: 'notifications',
    NOTIFICATION_PREFERENCES: 'notification_preferences',
    ACTIVITY_LOG: 'activity_log',
    SETTINGS: 'settings',
    FEEDBACK: 'feedback',
    VISITOR_IDEAS: 'visitor_ideas',
  },
  RPC: {
    FEEDBACK_CHECK_IN_DUE: 'feedback_check_in_due',
    FILTER_EVENTS: 'filter_events',
    EVENT_FILTER_OPTIONS: 'event_filter_options',
    KEEP_BOTH_EVENTS: 'keep_both_events',
    SET_EVENT_PRIORITY: 'set_event_priority',
    CREATE_EVENT_SERIES: 'create_event_series',
    DELETE_EVENT_SERIES: 'delete_event_series',
    NOTE_SECTIONS: 'note_sections',
    FILTER_NOTES: 'filter_notes',
  },
  FUNCTIONS: {
    GOOGLE_OAUTH_START: 'google-oauth-start',
    GOOGLE_OAUTH_COMPLETE: 'google-oauth-complete',
    GOOGLE_LIST_CALENDARS: 'google-list-calendars',
    GOOGLE_SYNC_EVENTS: 'google-sync-events',
    TELEGRAM_LINK: 'telegram-link',
    BROWSER_LINK: 'browser-link',
  },
  CHANNELS: {
    NOTIFICATIONS: (userId: string) => `notifications:${userId}`,
  },
} as const

export type ApiTable = (typeof API.TABLES)[keyof typeof API.TABLES]
export type ApiFunction = (typeof API.FUNCTIONS)[keyof typeof API.FUNCTIONS]
