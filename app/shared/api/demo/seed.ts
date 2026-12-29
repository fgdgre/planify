import type { User } from '@supabase/supabase-js'
import type { Database } from '../supabase/types/database'

type Tables = Database['public']['Tables']

export type DemoSeed = {
  [Table in 'calendar_events' | 'event_guests' | 'event_templates' | 'google_accounts' | 'note_events' | 'notes' | 'notifications' | 'notification_preferences' | 'activity_log' | 'settings']: Array<Tables[Table]['Row']>
}

export const DEMO_USER_ID = '00000000-0000-4000-8000-00000000d3a0'

/** The only identity in demo mode: what pages and middleware see as the signed-in user. */
export const DEMO_USER: User = {
  id: DEMO_USER_ID,
  email: 'demo@planify.app',
  aud: 'authenticated',
  role: 'authenticated',
  app_metadata: {},
  user_metadata: { first_name: 'Demo', last_name: 'User' },
  created_at: '2026-01-01T00:00:00.000Z',
}

/** Stable, valid UUIDs: `kind` is a hex digit that namespaces the table, so ids never collide. */
const seedId = (kind: 'c' | 'e' | 'a' | 'b', n: number) => `00000000-0000-4000-8000-${kind}${String(n).padStart(11, '0')}`

const ACCOUNT_IDS = {
  acme: seedId('c', 1),
  studio: seedId('c', 2),
  personal: seedId('c', 3),
} as const

const ACCOUNT_EMAILS = {
  acme: 'alex@acme.com',
  studio: 'alex@studio.io',
  personal: 'alex.morgan@gmail.com',
} as const

/** Same shape the settings page stores; mirrors the preset colours of the real app. */
const color = (colorName: string, [r, g, b]: [number, number, number]) => ({
  colorName,
  lightColors: {
    main: `rgb(${r}, ${g}, ${b})`,
    container: `rgba(${r}, ${g}, ${b}, 0.2)`,
    onContainer: `rgb(${r}, ${g}, ${b})`,
  },
})

type EventSpec = {
  key: string
  title: string
  /** 0 = Monday ... 4 = Friday */
  day: number
  start: [hour: number, minute: number]
  end: [hour: number, minute: number]
  account: keyof typeof ACCOUNT_IDS | null
  location?: string
  description?: string
  cancelled?: boolean
  organizer?: DemoPerson
  guests?: DemoPerson[]
  answer?: 'accepted' | 'declined' | 'needsAction' | 'tentative'
  call?: string
  repeats?: string
  priority?: 'low' | 'high'
}

const PEOPLE = {
  priya: ['Priya Shah', 'priya@acme.com'],
  jordan: ['Jordan Lee', 'jordan@studio.io'],
  sam: ['Sam Rivera', 'sam.rivera@gmail.com'],
  clinic: ['Smile Clinic', 'bookings@smileclinic.com'],
  yoga: ['Studio Flow', 'hello@studioflow.com'],
} as const
type DemoPerson = keyof typeof PEOPLE

const ACME_CALL = 'https://meet.google.com/pln-demo-q4s'

const EVENT_SPECS: EventSpec[] = [
  { key: 'standup-mon', title: 'Acme standup', day: 0, start: [9, 0], end: [9, 30], account: 'acme', description: 'Daily sync with the Acme product team.', organizer: 'priya', guests: ['priya', 'jordan'], answer: 'accepted', call: ACME_CALL, repeats: 'acme-standup' },
  { key: 'deep-work-mon', title: 'Deep work', day: 0, start: [10, 0], end: [12, 30], account: null, description: 'No meetings. Roadmap draft.' },
  { key: 'studio-review', title: 'Studio review', day: 0, start: [14, 0], end: [15, 0], account: 'studio', location: 'Zoom', organizer: 'jordan', guests: ['jordan'], answer: 'accepted' },
  { key: 'standup-tue', title: 'Acme standup', day: 1, start: [9, 0], end: [9, 30], account: 'acme', organizer: 'priya', guests: ['priya', 'jordan'], answer: 'accepted', call: ACME_CALL, repeats: 'acme-standup' },
  { key: 'client-call', title: 'Client call', day: 1, start: [11, 0], end: [12, 0], account: 'acme', priority: 'high', location: 'https://meet.google.com/pln-demo-q4s', description: 'Walk through the Q4 scope and open questions.', organizer: 'priya', guests: ['priya', 'jordan'], answer: 'accepted' },
  { key: 'design-sync', title: 'Design sync', day: 1, start: [11, 30], end: [12, 30], account: 'studio', organizer: 'jordan', guests: ['jordan', 'sam'], answer: 'tentative' },
  { key: 'dentist', title: 'Dentist', day: 1, start: [16, 0], end: [17, 0], account: 'personal', location: 'Smile Clinic', organizer: 'clinic' },
  { key: 'standup-wed', title: 'Acme standup', day: 2, start: [9, 0], end: [9, 30], account: 'acme', organizer: 'priya', guests: ['priya', 'jordan'], answer: 'accepted', call: ACME_CALL, repeats: 'acme-standup' },
  { key: 'deep-work-wed', title: 'Deep work', day: 2, start: [13, 0], end: [16, 0], account: null },
  { key: 'planning', title: 'Sprint planning', day: 3, start: [10, 0], end: [11, 30], account: 'acme', location: 'Office, room 2', organizer: 'priya', guests: ['priya', 'jordan'], answer: 'needsAction' },
  { key: 'lunch', title: 'Lunch with Sam', day: 3, start: [12, 30], end: [13, 30], account: 'personal', organizer: 'sam', guests: ['sam'], answer: 'accepted' },
  { key: 'prep', title: 'Prepare demo for Studio', day: 3, start: [15, 0], end: [16, 0], account: null, description: 'Slides and a click-through of the new flow.' },
  { key: 'standup-fri', title: 'Acme standup', day: 4, start: [9, 0], end: [9, 30], account: 'acme', organizer: 'priya', guests: ['priya', 'jordan'], answer: 'accepted', call: ACME_CALL, repeats: 'acme-standup' },
  { key: 'studio-demo', title: 'Studio demo', day: 4, start: [11, 0], end: [12, 0], account: 'studio', location: 'Zoom', description: 'Join: https://zoom.us/j/5550100200', organizer: 'jordan', guests: ['jordan', 'priya'], answer: 'needsAction', call: 'https://zoom.us/j/5550100200', priority: 'high' },
  { key: 'retro', title: 'Weekly retro', day: 4, start: [16, 0], end: [17, 0], account: null },
  { key: 'standup-next', title: 'Acme standup', day: 7, start: [9, 0], end: [9, 30], account: 'acme', organizer: 'priya', guests: ['priya', 'jordan'], answer: 'accepted', call: ACME_CALL, repeats: 'acme-standup' },
  { key: 'workshop', title: 'Studio workshop', day: 7, start: [13, 0], end: [15, 0], account: 'studio', location: 'Studio, big room', organizer: 'jordan', guests: ['jordan', 'sam'], answer: 'needsAction' },
  { key: 'yoga', title: 'Yoga class', day: 2, start: [16, 0], end: [17, 0], account: 'personal', location: 'Studio Flow', cancelled: true, organizer: 'yoga', answer: 'accepted' },
]

const FULL_DAY = 1

/** Monday 00:00 (local time) of the week containing `date`. */
function startOfWeek(date: Date): Date {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  return monday
}

const eventId = (key: string) => seedId('e', EVENT_SPECS.findIndex((spec) => spec.key === key) + 1)

/**
 * Builds the demo workspace relative to `now`: the events always land in the
 * current week and the fullest day is today, so the calendar and Home never look stale.
 * Rows are typed with the generated schema, so a schema change breaks the build
 * here instead of silently drifting from the real backend.
 */
export function createSeed(now: Date): DemoSeed {
  const monday = startOfWeek(now)
  const stamp = now.toISOString()

  const today = (now.getDay() + 6) % 7
  const dayOf = (day: number) => (day === FULL_DAY ? today : day === today ? FULL_DAY : day)
  const at = (day: number, [hour, minute]: [number, number]) =>
    new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + day, hour, minute).toISOString()

  const google_accounts: DemoSeed['google_accounts'] = [
    { email: ACCOUNT_EMAILS.acme, name: 'Alex Morgan (Acme)', id: ACCOUNT_IDS.acme, googleUserId: 'g-acme' },
    { email: ACCOUNT_EMAILS.studio, name: 'Alex Morgan (Studio)', id: ACCOUNT_IDS.studio, googleUserId: 'g-studio' },
    { email: ACCOUNT_EMAILS.personal, name: 'Alex Morgan', id: ACCOUNT_IDS.personal, googleUserId: 'g-personal' },
  ].map(({ email, name, id, googleUserId }, index) => ({
    id,
    user_id: DEMO_USER_ID,
    google_user_id: googleUserId,
    email,
    display_name: name,
    picture_url: null,
    // Placeholders: the demo never talks to Google, and the app never selects these columns.
    access_token: 'demo-not-a-token',
    refresh_token: 'demo-not-a-token',
    expires_at: '2099-01-01T00:00:00.000Z',
    scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
    is_active: true,
    reconnect_needed_at: null,
    created_at: new Date(now.getTime() - (3 - index) * 86_400_000).toISOString(),
    updated_at: stamp,
  }))

  const calendar_events: DemoSeed['calendar_events'] = EVENT_SPECS.map((spec) => ({
    id: eventId(spec.key),
    user_id: DEMO_USER_ID,
    google_account_id: spec.account ? ACCOUNT_IDS[spec.account] : null,
    is_internal: spec.account === null,
    calendar_id: null,
    external_event_id: null,
    title: spec.title,
    description: spec.description ?? null,
    location: spec.location ?? null,
    start_at: at(dayOf(spec.day), spec.start),
    end_at: at(dayOf(spec.day), spec.end),
    all_day: false,
    status: spec.cancelled ? 'cancelled' : 'confirmed',
    response_status: spec.answer ?? null,
    ical_uid: null,
    creator_email: spec.organizer ? PEOPLE[spec.organizer][1] : null,
    organizer_email: spec.organizer ? PEOPLE[spec.organizer][1] : spec.account ? ACCOUNT_EMAILS[spec.account] : null,
    organizer_name: spec.organizer ? PEOPLE[spec.organizer][0] : null,
    html_link: null,
    meeting_url: spec.call ?? null,
    recurring_event_id: spec.repeats ?? null,
    priority: spec.priority ?? null,
    recurrence_rule: null,
    etag: null,
    updated_at_google: null,
    synced_at: stamp,
  }))

  const event_guests: DemoSeed['event_guests'] = EVENT_SPECS.flatMap((spec) => {
    const guest = (email: string, name: string, response: string) => ({ event_id: eventId(spec.key), user_id: DEMO_USER_ID, email, name, response })
    if (!spec.guests) return []
    return [
      ...spec.guests.map((person) => guest(PEOPLE[person][1], PEOPLE[person][0], 'accepted')),
      ...(spec.account && spec.answer ? [guest(ACCOUNT_EMAILS[spec.account], 'Alex Morgan', spec.answer)] : []),
    ]
  })

  const note_events: DemoSeed['note_events'] = []

  const note = (
    index: number,
    title: string,
    text: string,
    linkedEventKeys: string[],
    ageDays: number,
  ): DemoSeed['notes'][number] => {
    const when = new Date(now.getTime() - ageDays * 86_400_000).toISOString()
    linkedEventKeys.forEach((key) => {
      note_events.push({
        id: seedId('b', note_events.length + 1),
        note_id: seedId('a', index),
        calendar_event_id: eventId(key),
        user_id: DEMO_USER_ID,
        created_at: when,
      })
    })
    return {
      id: seedId('a', index),
      user_id: DEMO_USER_ID,
      title,
      content: `<p>${text}</p>`,
      content_text: text,
      created_at: when,
      updated_at: when,
    }
  }

  const notes: DemoSeed['notes'] = [
    note(1, 'Client call: Q4 scope', 'Agreed to ship the reporting export first. Follow up on the budget by Friday.', ['client-call'], 1),
    note(2, 'Sprint planning decisions', 'Pick up the calendar sync bug, defer the mobile layout. Capacity is 18 points.', ['planning'], 2),
    note(3, 'Studio demo checklist', 'Slides, click-through, fallback screenshots. Ask for feedback on onboarding.', ['studio-demo', 'prep'], 0),
    note(4, 'Product ideas', 'Weekly digest email, quick capture shortcut, tags for notes.', [], 4),
    note(5, 'Reading list', 'Shape Up, The Mom Test, a talk on calendar UX.', [], 6),
    note(6, 'Groceries', 'Coffee, oat milk, bananas, pasta.', [], 3),
    note(7, 'Acme standup notes', 'Blocked on API access, Alex shares credentials today. Demo moves to Thursday.', ['standup-mon'], 0),
  ]

  const settings: DemoSeed['settings'] = [
    {
      user_id: DEMO_USER_ID,
      created_at: stamp,
      updated_at: stamp,
      preferences: {
        eventsColors: {
          internal: color('personal', [120, 120, 120]),
          [ACCOUNT_IDS.acme]: color('blue', [47, 120, 224]),
          [ACCOUNT_IDS.studio]: color('green', [31, 154, 84]),
          [ACCOUNT_IDS.personal]: color('red', [220, 107, 31]),
        },
      },
    },
  ]

  const notificationAt = (minutesAgo: number) => new Date(now.getTime() - minutesAgo * 60_000).toISOString()

  const eventNotification = (
    index: number,
    type: 'event_created' | 'event_invited',
    eventKey: string,
    author: [name: string, email: string],
    minutesAgo: number,
    read: boolean,
  ): DemoSeed['notifications'][number] => {
    const spec = EVENT_SPECS.find((candidate) => candidate.key === eventKey)!
    const createdAt = notificationAt(minutesAgo)
    return {
      id: seedId('a', 100 + index),
      user_id: DEMO_USER_ID,
      type,
      source: 'google',
      title: spec.title,
      description: spec.location ?? null,
      author_name: author[0],
      author_email: author[1],
      calendar_event_id: eventId(eventKey),
      event_start_at: at(dayOf(spec.day), spec.start),
      read_at: read ? createdAt : null,
      created_at: createdAt,
      recurring_event_id: null,
      recurrence_rule: null,
      occurrence_count: null,
      reminder_lead_minutes: null,
      all_day: false,
      previous_start_at: null,
      priority: spec.priority ?? null,
    }
  }

  const otherNotification = (
    index: number,
    fields: Pick<DemoSeed['notifications'][number], 'type' | 'source' | 'title' | 'description' | 'author_name' | 'author_email' | 'event_start_at'>,
    minutesAgo: number,
    read: boolean,
  ): DemoSeed['notifications'][number] => {
    const createdAt = notificationAt(minutesAgo)
    return {
      id: seedId('a', 100 + index),
      user_id: DEMO_USER_ID,
      calendar_event_id: null,
      read_at: read ? createdAt : null,
      created_at: createdAt,
      recurring_event_id: null,
      recurrence_rule: null,
      occurrence_count: null,
      reminder_lead_minutes: null,
      all_day: false,
      previous_start_at: null,
      priority: null,
      ...fields,
    }
  }

  const jordan: [string, string] = [...PEOPLE.jordan]
  const alex: [string, string] = ['Alex Morgan', 'alex@acme.com']

  const notifications: DemoSeed['notifications'] = [
    eventNotification(1, 'event_invited', 'studio-demo', jordan, 25, false),
    { ...eventNotification(2, 'event_invited', 'yoga', ['Studio Flow', 'hello@studioflow.com'], 70, false), type: 'event_cancelled' },
    {
      ...eventNotification(8, 'event_created', 'design-sync', jordan, 100, true),
      type: 'event_conflict',
      source: 'app',
      title: 'Client call and Design sync',
      description: 'You said yes to "Client call". You said maybe to "Design sync". Keep "Client call", it has the higher priority.\nClient call: high priority, you said yes\nDesign sync: normal priority, you said maybe',
      author_name: null,
      author_email: null,
    },
    eventNotification(3, 'event_invited', 'workshop', jordan, 130, false),
    eventNotification(4, 'event_created', 'client-call', alex, 60 * 26, true),
    otherNotification(5, {
      type: 'account_connected',
      source: 'app',
      title: 'Google account connected',
      description: 'alex@studio.io',
      author_name: 'Alex Morgan (Studio)',
      author_email: 'alex@studio.io',
      event_start_at: null,
    }, 60 * 30, true),
    otherNotification(6, {
      type: 'preferences_updated',
      source: 'app',
      title: 'Preferences updated',
      description: null,
      author_name: 'Demo User',
      author_email: 'demo@planify.app',
      event_start_at: null,
    }, 60 * 31, true),
    eventNotification(7, 'event_created', 'dentist', ['Smile Clinic', 'bookings@smileclinic.com'], 60 * 50, true),
  ]

  const activity = (
    index: number,
    action: DemoSeed['activity_log'][number]['action'],
    title: string,
    details: string | null,
    minutesAgo: number,
  ): DemoSeed['activity_log'][number] => ({
    id: seedId('a', 200 + index),
    user_id: DEMO_USER_ID,
    action,
    title,
    details,
    entity_id: null,
    assistant_name: null,
    restorable_until: null,
    restored_at: null,
    created_at: notificationAt(minutesAgo),
  })

  const activity_log: DemoSeed['activity_log'] = [
    activity(1, 'note_created', 'Studio demo checklist', null, 40),
    activity(2, 'event_updated', 'Prepare demo for Studio', null, 90),
    activity(3, 'event_created', 'Weekly retro', null, 60 * 5),
    activity(4, 'account_connected', 'Google account connected', 'alex@studio.io', 60 * 30),
    activity(5, 'preferences_updated', 'Preferences updated', null, 60 * 31),
    activity(6, 'note_deleted', 'Old draft', null, 60 * 48),
  ]

  const template = (index: number, fields: Pick<DemoSeed['event_templates'][number], 'name' | 'title'> & Partial<DemoSeed['event_templates'][number]>): DemoSeed['event_templates'][number] => ({
    id: seedId('b', 500 + index),
    user_id: DEMO_USER_ID,
    description: null,
    location: null,
    all_day: false,
    start_time: null,
    duration_minutes: 60,
    recurrence_rule: null,
    priority: null,
    note_id: null,
    note_title: null,
    note_content: null,
    created_at: stamp,
    updated_at: stamp,
    ...fields,
  })

  const event_templates: DemoSeed['event_templates'] = [
    template(1, {
      name: 'Client call', title: 'Call with a client', duration_minutes: 45, priority: 'high',
      note_title: 'Client call', note_content: '<p>Goal:</p><p>Questions:</p><p>Next steps:</p>',
    }),
    template(2, { name: 'Weekly planning', title: 'Weekly planning', start_time: '09:30', duration_minutes: 30, recurrence_rule: 'RRULE:FREQ=WEEKLY;BYDAY=MO', note_id: seedId('a', 4) }),
  ]

  return { google_accounts, calendar_events, event_guests, event_templates, note_events, notes, notifications, notification_preferences: [], activity_log, settings }
}
