export const SOURCE_APP = 'planify-web'

export const MAX_PROPERTY_LENGTH = 200

export const ANALYTICS_PROPERTIES = {
  source_app: 'string',
  feature: 'string',
  page: 'string',
  page_path: 'string',
  device_type: 'string',
  is_authenticated: 'boolean',
  source: 'string',
  utm_source: 'string',
  utm_medium: 'string',
  utm_campaign: 'string',
  utm_content: 'string',
  utm_term: 'string',
  ad_platform: 'string',
  referrer_domain: 'string',
  landing_page: 'string',
  last_cta: 'string',
  name: 'string',
  section: 'string',
  destination: 'string',
  auth_method: 'string',
  is_confirmation_required: 'boolean',
  endpoint: 'string',
  method: 'string',
  status_code: 'number',
  error_code: 'string',
  error_message: 'string',
  error_name: 'string',
  read_success_count: 'number',
  suppressed_error_count: 'number',
} as const

export const CONTEXT_PROPERTIES = [
  'source_app',
  'feature',
  'page',
  'page_path',
  'device_type',
  'is_authenticated',
  'source',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'ad_platform',
  'referrer_domain',
  'landing_page',
  'last_cta',
] as const

export const ANALYTICS_EVENTS = {
  page_view: [],
  section_view: ['section'],
  cta_click: ['name', 'section', 'destination'],
  link_click: ['name', 'section', 'destination'],
  button_click: ['name', 'section'],
  form_submit: ['name', 'auth_method'],
  signup_success: ['auth_method', 'is_confirmation_required'],
  login_success: ['auth_method'],
  logout: [],
  request_success: ['endpoint', 'method', 'status_code'],
  request_error: ['endpoint', 'method', 'status_code', 'error_code', 'error_message'],
  requests_summary: ['read_success_count', 'suppressed_error_count'],
  app_error: ['error_name', 'error_message'],
  feedback_sent: ['name'],
} as const

export const ANALYTICS_PAGES = {
  '/': { feature: 'landing', page: 'home' },
  '/guides/merge-google-calendars': { feature: 'marketing', page: 'guide_merge_google_calendars' },
  '/features/meeting-notes': { feature: 'marketing', page: 'feature_meeting_notes' },
  '/features/calendar-change-notifications': { feature: 'marketing', page: 'feature_change_notifications' },
  '/for/freelancers': { feature: 'marketing', page: 'for_freelancers' },
  '/privacy-policy': { feature: 'legal', page: 'privacy_policy' },
  '/terms-of-service': { feature: 'legal', page: 'terms_of_service' },
  '/login': { feature: 'auth', page: 'login' },
  '/signup': { feature: 'auth', page: 'signup' },
  '/confirm': { feature: 'auth', page: 'confirm_email' },
  '/forgot-password': { feature: 'auth', page: 'forgot_password' },
  '/reset-password': { feature: 'auth', page: 'reset_password' },
  '/app': { feature: 'dashboard', page: 'dashboard' },
  '/app/calendar': { feature: 'calendar', page: 'calendar' },
  '/app/notes': { feature: 'notes', page: 'notes' },
  '/app/notifications': { feature: 'notifications', page: 'notifications' },
  '/app/settings': { feature: 'settings', page: 'settings' },
} as const

export const TRACKED_SECTIONS = [
  'nav',
  'hero',
  'pain',
  'demo',
  'demo_step_1',
  'demo_step_2',
  'demo_step_3',
  'demo_step_4',
  'demo_step_5',
  'free_time',
  'reminders',
  'assistant',
  'fit',
  'feature_cards',
  'steps',
  'why_planify',
  'security',
  'comparison',
  'feature_accounts',
  'feature_notes',
  'feature_notifications',
  'coming_soon',
  'faq',
  'help',
  'related',
  'article',
  'footer',
  'auth_form',
  'sidebar',
  'header',
  'dashboard',
  'calendar',
  'notes',
  'notifications',
  'settings',
  'event_sidebar',
  'note_sidebar',
  'google_connect',
  'feedback_check_in',
] as const

export const SECTIONS_WITHOUT_VIEW_EVENT: readonly string[] = [
  'nav',
  'auth_form',
  'sidebar',
  'header',
  'dashboard',
  'calendar',
  'notes',
  'notifications',
  'settings',
  'feedback_check_in',
]

export const TRACKED_ELEMENTS = {
  nav_logo: 'link_click',
  nav_anchor: 'link_click',
  nav_login: 'cta_click',
  nav_signup: 'cta_click',
  hero_signup: 'cta_click',
  hero_how_it_works: 'link_click',
  demo_take_control: 'button_click',
  demo_resume: 'button_click',
  demo_open: 'link_click',
  demo_account: 'button_click',
  demo_skip: 'button_click',
  demo_continue: 'button_click',
  security_privacy: 'link_click',
  assistant_question: 'button_click',
  feature_details_signup: 'cta_click',
  feature_details_link: 'link_click',
  coming_soon_signup: 'cta_click',
  faq_question: 'button_click',
  help_idea: 'cta_click',
  help_code: 'link_click',
  idea_send: 'cta_click',
  related_page: 'link_click',
  breadcrumb: 'link_click',
  article_signup: 'cta_click',
  footer_signup: 'cta_click',
  footer_page: 'link_click',
  footer_privacy: 'link_click',
  footer_terms: 'link_click',
  login_submit: 'cta_click',
  login_google: 'cta_click',
  login_forgot_password: 'link_click',
  login_to_signup: 'link_click',
  signup_submit: 'cta_click',
  signup_google: 'cta_click',
  signup_to_login: 'link_click',
  forgot_password_submit: 'cta_click',
  reset_password_submit: 'cta_click',
  confirm_to_login: 'link_click',
  sidebar_link: 'link_click',
  sidebar_toggle: 'button_click',
  sidebar_logout: 'button_click',
  sidebar_connect_google: 'cta_click',
  sidebar_calendar_toggle: 'button_click',
  dashboard_new_event: 'cta_click',
  dashboard_join_meeting: 'link_click',
  dashboard_new_note: 'cta_click',
  dashboard_connect_google: 'cta_click',
  dashboard_open_calendar: 'link_click',
  home_plan_free_time: 'link_click',
  dashboard_open_notes: 'link_click',
  dashboard_open_notifications: 'link_click',
  calendar_new_event: 'cta_click',
  calendar_sync: 'button_click',
  calendar_filter: 'button_click',
  event_save: 'cta_click',
  event_delete: 'button_click',
  event_add_note: 'button_click',
  notes_new_note: 'cta_click',
  note_save: 'cta_click',
  note_delete: 'button_click',
  note_link_event: 'button_click',
  notifications_filter: 'button_click',
  notifications_mark_all_read: 'button_click',
  notifications_refresh: 'button_click',
  settings_save: 'cta_click',
  template_save: 'cta_click',
  settings_connect_google: 'cta_click',
  settings_reconnect_google: 'cta_click',
  settings_disconnect_google: 'button_click',
  settings_color: 'button_click',
  google_connect_confirm: 'cta_click',
  google_connect_cancel: 'button_click',
  sidebar_feedback: 'button_click',
  feedback_send: 'cta_click',
  feedback_check_in_answer: 'button_click',
  feedback_check_in_send: 'cta_click',
  feedback_check_in_dismiss: 'button_click',
} as const

export const USER_PROPERTIES = [
  'initial_source',
  'initial_utm_source',
  'initial_utm_medium',
  'initial_utm_campaign',
  'initial_utm_content',
  'initial_utm_term',
  'initial_ad_platform',
  'initial_referrer_domain',
  'initial_landing_page',
] as const

export const ATTRIBUTION_QUERY_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const

export const AD_CLICK_ID_PLATFORMS = {
  gclid: 'google',
  gbraid: 'google',
  wbraid: 'google',
  fbclid: 'meta',
  ttclid: 'tiktok',
  msclkid: 'microsoft',
  li_fat_id: 'linkedin',
  twclid: 'x',
} as const

export const SEARCH_ENGINE_DOMAINS = ['google.', 'bing.com', 'duckduckgo.com', 'yahoo.', 'yandex.', 'ecosia.org', 'brave.com'] as const

export const AUTOMATED_VISITOR_PATTERN = /bot|crawl|spider|headless|lighthouse|pagespeed|prerender|playwright|puppeteer/i

export const LOCAL_HOST_PATTERN = /^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$/

export const INTERNAL_ACCOUNT_IDS: readonly string[] = [
  'f3dd19c9-a2b5-4247-8e14-da89208d5b4c',
  'ee486311-3bd4-4ec1-91db-593a5dae0bd2',
  '9ff8c49c-32dc-4fd1-83bb-74c95d5b7fd9',
]
export const INTERNAL_BROWSER_KEY = 'planify:internal-browser'

export const EVENT_BUDGET = {
  maxEventsPerPageLoad: 400,
  maxQueuedBeforeReady: 100,
} as const

export const AMPLITUDE_PRIVACY = {
  identityStorage: 'none',
  trackIpAddress: false,
} as const

export const REQUEST_TRACKING = {
  maxSameErrorPerPage: 3,
  endpointQueryKeys: { 'auth/v1/token': 'grant_type' } as Record<string, string>,
  readMethods: ['GET', 'HEAD', 'OPTIONS'],
  countedOnlyEndpoints: [
    'auth/v1/token:refresh_token',
    'functions/v1/google-sync-events',
    'functions/v1/google-list-calendars',
  ],
} as const

export const ERROR_TRACKING = {
  maxReportsPerPageLoad: 10,
  ignoredMessages: [
    'ResizeObserver loop limit exceeded',
    'ResizeObserver loop completed with undelivered notifications',
    'Failed to fetch',
    'Load failed',
    'NetworkError when attempting to fetch resource',
    'Importing a module script failed',
    'Script error.',
  ],
  ignoredScriptUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari-(web-)?extension:\/\//],
} as const

export type AnalyticsEvent = keyof typeof ANALYTICS_EVENTS
export type AnalyticsProperty = keyof typeof ANALYTICS_PROPERTIES
export type ContextProperty = (typeof CONTEXT_PROPERTIES)[number]
export type TrackedElement = keyof typeof TRACKED_ELEMENTS
export type TrackedSection = (typeof TRACKED_SECTIONS)[number]
export type UserProperty = (typeof USER_PROPERTIES)[number]
export type ClickEvent = (typeof TRACKED_ELEMENTS)[TrackedElement]

type PropertyValue<P extends AnalyticsProperty> = (typeof ANALYTICS_PROPERTIES)[P] extends 'number'
  ? number
  : (typeof ANALYTICS_PROPERTIES)[P] extends 'boolean'
    ? boolean
    : string

export type EventProps<E extends AnalyticsEvent> = {
  [P in (typeof ANALYTICS_EVENTS)[E][number] | ContextProperty]?: PropertyValue<P> | null
}

export type ContextProps = { [P in ContextProperty]?: PropertyValue<P> | null }
export type UserProps = { [P in UserProperty]?: string | null }
export type CleanProps = Record<string, string | number | boolean>
