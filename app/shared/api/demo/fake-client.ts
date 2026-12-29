import { FunctionsHttpError } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../supabase/types/database'
import { FakeQueryBuilder, type FakeTable } from './fake-query'
import { runFakeFilter } from './fake-filters'
import { createSeed, DEMO_USER, DEMO_USER_ID, type DemoSeed } from './seed'
import { API } from '@shared/constants/api'
import { conflictKeyOf, type ConflictSide } from '@shared/lib/conflict-key'

type DbClient = SupabaseClient<Database>
type Tables = Database['public']['Tables']

const NOT_AVAILABLE = { message: 'Not available in the demo' }

const newId = () => crypto.randomUUID()

/**
 * Per-table knowledge the real database has: primary key and column defaults.
 * Typed against the generated rows, so a new required column fails the build.
 */
function createTables(seed: DemoSeed): Record<string, FakeTable> {
  const now = () => new Date().toISOString()

  const tables: Record<string, FakeTable> = {
    calendar_events: {
      primaryKey: 'id',
      rows: seed.calendar_events,
      defaults: () =>
        ({
          id: newId(),
          user_id: DEMO_USER_ID,
          google_account_id: null,
          is_internal: false,
          calendar_id: null,
          external_event_id: null,
          title: null,
          description: null,
          location: null,
          all_day: false,
          status: 'confirmed',
          response_status: null,
          ical_uid: null,
          creator_email: null,
          organizer_email: null,
          organizer_name: null,
          html_link: null,
          meeting_url: null,
          recurring_event_id: null,
          priority: null,
          recurrence_rule: null,
          etag: null,
          updated_at_google: null,
          synced_at: now(),
        }) satisfies Omit<Tables['calendar_events']['Row'], 'start_at' | 'end_at'>,
      onDelete: (removed) => {
        const ids = removed.map((event) => event.id)
        tables.note_events!.rows = tables.note_events!.rows.filter((link) => !ids.includes(link.calendar_event_id))
        tables.event_guests!.rows = tables.event_guests!.rows.filter((guest) => !ids.includes(guest.event_id))
        tables.notifications!.rows.forEach((notification) => {
          if (ids.includes(notification.calendar_event_id)) notification.calendar_event_id = null
        })
      },
    },
    event_guests: {
      primaryKey: 'email',
      rows: seed.event_guests ?? [],
      defaults: () => ({ user_id: DEMO_USER_ID, name: null, response: null }) satisfies Omit<Tables['event_guests']['Row'], 'event_id' | 'email'>,
    },
    event_conflicts: {
      primaryKey: 'first_key',
      rows: [],
      defaults: () => ({ user_id: DEMO_USER_ID, kept_at: null, seen_at: now() }) satisfies Omit<Tables['event_conflicts']['Row'], 'first_key' | 'second_key' | 'gaps'>,
    },
    event_templates: {
      primaryKey: 'id',
      rows: seed.event_templates ?? [],
      defaults: () =>
        ({
          id: newId(),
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
          created_at: now(),
          updated_at: now(),
        }) satisfies Omit<Tables['event_templates']['Row'], 'name' | 'title'>,
    },
    notes: {
      primaryKey: 'id',
      rows: seed.notes,
      defaults: () =>
        ({
          id: newId(),
          user_id: DEMO_USER_ID,
          content: '',
          content_text: null,
          created_at: now(),
          updated_at: now(),
        }) satisfies Omit<Tables['notes']['Row'], 'title'>,
      onDelete: (removed) => {
        const ids = removed.map((note) => note.id)
        tables.note_events!.rows = tables.note_events!.rows.filter((link) => !ids.includes(link.note_id))
        tables.event_templates!.rows.forEach((template) => {
          if (ids.includes(template.note_id)) template.note_id = null
        })
      },
    },
    note_events: {
      primaryKey: 'id',
      rows: seed.note_events ?? [],
      defaults: () =>
        ({
          id: newId(),
          user_id: DEMO_USER_ID,
          created_at: now(),
        }) satisfies Omit<Tables['note_events']['Row'], 'note_id' | 'calendar_event_id'>,
    },
    notifications: {
      primaryKey: 'id',
      rows: seed.notifications,
      defaults: () =>
        ({
          id: newId(),
          user_id: DEMO_USER_ID,
          description: null,
          author_name: null,
          author_email: null,
          calendar_event_id: null,
          event_start_at: null,
          read_at: null,
          created_at: now(),
          recurring_event_id: null,
          recurrence_rule: null,
          occurrence_count: null,
          reminder_lead_minutes: null,
          all_day: false,
          previous_start_at: null,
          conflict: null,
          priority: null,
        }) satisfies Omit<Tables['notifications']['Row'], 'type' | 'source' | 'title'>,
    },
    notification_preferences: {
      primaryKey: 'user_id',
      rows: seed.notification_preferences ?? [],
      defaults: () =>
        ({
          user_id: DEMO_USER_ID,
          event_created: true,
          event_invited: true,
          event_moved: true,
          event_cancelled: true,
          event_deleted: true,
          event_conflict: true,
          account_connected: true,
          account_disconnected: true,
          account_reconnect: true,
          preferences_updated: true,
          updated_at: now(),
        }) satisfies Tables['notification_preferences']['Row'],
    },
    activity_log: {
      primaryKey: 'id',
      rows: seed.activity_log ?? [],
      defaults: () =>
        ({
          id: newId(),
          user_id: DEMO_USER_ID,
          details: null,
          entity_id: null,
          assistant_name: null,
          restorable_until: null,
          restored_at: null,
          created_at: now(),
        }) satisfies Omit<Tables['activity_log']['Row'], 'action' | 'title'>,
    },
    settings: {
      primaryKey: 'user_id',
      rows: seed.settings,
      defaults: () =>
        ({
          user_id: DEMO_USER_ID,
          created_at: now(),
          updated_at: now(),
        }) satisfies Omit<Tables['settings']['Row'], 'preferences'>,
    },
    google_accounts: {
      primaryKey: 'id',
      rows: seed.google_accounts,
      defaults: () =>
        ({
          id: newId(),
          user_id: DEMO_USER_ID,
          display_name: null,
          picture_url: null,
          is_active: true,
          reconnect_needed_at: null,
          scopes: [],
          created_at: now(),
          updated_at: now(),
        }) satisfies Omit<Tables['google_accounts']['Row'], 'access_token' | 'refresh_token' | 'email' | 'expires_at' | 'google_user_id'>,
      // calendar_events.google_account_id: a removed account takes its events with it.
      onDelete: (removed) => {
        const events = tables.calendar_events!
        const ids = removed.map((account) => account.id)
        const gone = events.rows.filter((event) => ids.includes(event.google_account_id))
        events.rows = events.rows.filter((event) => !gone.includes(event))
        events.onDelete?.(gone)
      },
    },
  }

  return tables
}

const unavailable = async () => ({ data: { user: null, session: null }, error: NOT_AVAILABLE })

function createFakeAuth() {
  const session = {
    access_token: 'demo-access-token',
    refresh_token: 'demo-refresh-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: DEMO_USER,
  }

  return {
    getSession: async () => ({ data: { session }, error: null }),
    getUser: async () => ({ data: { user: DEMO_USER }, error: null }),
    // The demo user never signs in or out, so there is nothing to emit.
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => ({ error: NOT_AVAILABLE }),
    updateUser: unavailable,
    getUserIdentities: async () => ({
      data: { identities: [{ identity_id: 'demo-email', provider: 'email', identity_data: { email: DEMO_USER.email } }] },
      error: null,
    }),
    unlinkIdentity: unavailable,
    signInWithPassword: unavailable,
    signUp: unavailable,
    signInWithOAuth: unavailable,
    resetPasswordForEmail: async () => ({ data: null, error: NOT_AVAILABLE }),
    oauth: {
      listGrants: async () => ({ data: [], error: null }),
      revokeGrant: unavailable,
      getAuthorizationDetails: unavailable,
      approveAuthorization: unavailable,
      denyAuthorization: unavailable,
    },
  }
}

/** Fails the way a deployed function does, so callers need no demo-specific branch. */
const demoUnavailableError = () =>
  new FunctionsHttpError(
    new Response(JSON.stringify({ error: 'demo_unavailable' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    }),
  )

function createFakeFunctions() {
  return {
    /** Accepts `name?query` since the real invoke has no query option; the query is irrelevant here. */
    invoke: async (nameWithQuery: string, options?: { method?: string; body?: unknown }) => {
      const name = nameWithQuery.split('?')[0]

      if (name === API.FUNCTIONS.TELEGRAM_LINK && options?.method === 'GET') {
        return {
          data: {
            linked: false,
            username: null,
            leadMinutes: [15],
            messageDetails: ['account_name', 'account_email', 'location', 'meeting', 'notes'],
            notificationTypes: ['event_created', 'event_invited', 'event_moved', 'event_cancelled', 'event_conflict', 'account_reconnect'],
          },
          error: null,
        }
      }

      if (name === API.FUNCTIONS.BROWSER_LINK && (options?.body as { action?: string } | undefined)?.action === 'status') {
        return {
          data: {
            publicKey: 'demo',
            browsers: [],
            notificationTypes: ['event_created', 'event_invited', 'event_moved', 'event_cancelled', 'event_conflict', 'account_reconnect'],
          },
          error: null,
        }
      }

      if (name === API.FUNCTIONS.GOOGLE_LIST_CALENDARS || name === API.FUNCTIONS.GOOGLE_SYNC_EVENTS) {
        return { data: { ok: true }, error: null }
      }

      return { data: null, error: demoUnavailableError() }
    },
  }
}

function createFakeChannel() {
  const channel = {
    on: () => channel,
    subscribe: (callback?: (status: 'SUBSCRIBED') => void) => {
      callback?.('SUBSCRIBED')
      return channel
    },
    unsubscribe: async () => 'ok' as const,
  }
  return channel
}

const seriesKey = (event: Record<string, unknown>) => {
  const externalId = typeof event.external_event_id === 'string' ? event.external_event_id : ''
  const series = event.recurring_event_id ?? /^(.+)_\d{8}(?:T\d{6}Z)?$/.exec(externalId)?.[1]
  return series ? [event.google_account_id, event.calendar_id, series].join('|') : event.id
}

const createSeries = (tables: Record<string, FakeTable>, { new_event: event, dates }: Record<string, unknown>) => {
  const table = tables.calendar_events!
  const series = newId()
  const added = (dates as object[]).map((date) => ({ ...table.defaults?.(), ...(event as object), ...date, is_internal: true, recurring_event_id: series }) as Record<string, any>)
  table.rows.push(...added)
  return added.map(({ id }) => id)
}

const deleteSeries = (tables: Record<string, FakeTable>, { target_event_id: id }: Record<string, unknown>) => {
  const events = tables.calendar_events!
  const target = events.rows.find((event) => event.id === id && event.is_internal && event.recurring_event_id)
  if (!target) return 0

  const removed = events.rows.filter((event) => event.is_internal && event.recurring_event_id === target.recurring_event_id && Date.parse(event.start_at) >= Date.parse(target.start_at))
  events.rows = events.rows.filter((event) => !removed.includes(event))
  events.onDelete?.(removed)
  return removed.length
}

const setPriority = (tables: Record<string, FakeTable>, { target_event_id: id, new_priority: priority, whole_series: wholeSeries }: Record<string, unknown>) => {
  const { rows } = tables.calendar_events!
  const target = rows.find((event) => event.id === id)
  if (!target) return 0

  const changed = wholeSeries && target.recurring_event_id ? rows.filter((event) => seriesKey(event) === seriesKey(target)) : [target]
  changed.forEach((event) => {
    event.priority = priority ?? null
  })
  return changed.length
}

const keepBoth = (tables: Record<string, FakeTable>, { first_event_id: one, second_event_id: two, keep = true }: Record<string, unknown>) => {
  const pair = tables.calendar_events!.rows.filter(({ id }) => id === one || id === two)
  const [first, second] = pair.map((event) => conflictKeyOf(event as ConflictSide)).sort()
  if (pair.length !== 2 || first === second) return false

  const table = tables.event_conflicts!
  const known = table.rows.find((row) => row.first_key === first && row.second_key === second)
  const kept_at = keep ? new Date().toISOString() : null
  if (known) known.kept_at = kept_at
  else table.rows.push({ ...table.defaults?.(), first_key: first, second_key: second, gaps: [0], kept_at })
  return true
}

/**
 * An in-memory Supabase client for the public demo. It implements only what
 * the app calls (see the fake query builder) and keeps all data in the page, so
 * nothing reaches the network and nothing persists beyond a reload.
 */
export function createFakeClient(seed: DemoSeed = createSeed(new Date())): DbClient {
  const tables = createTables(seed)

  const client = {
    from(name: string) {
      const table = tables[name]
      if (!table) throw new Error(`Fake database: unknown table "${name}"`)
      return new FakeQueryBuilder(table)
    },
    auth: createFakeAuth(),
    functions: createFakeFunctions(),
    rpc: async (name: string, args: Record<string, unknown>) => {
      const filtered = runFakeFilter(tables, name, args)
      if (filtered) return filtered
      if (name === 'create_event_series') return { data: createSeries(tables, args), error: null }
      if (name === 'delete_event_series') return { data: deleteSeries(tables, args), error: null }
      if (name === 'set_event_priority') return { data: setPriority(tables, args), error: null }
      if (name === 'keep_both_events') return { data: keepBoth(tables, args), error: null }
      if (name !== 'dismiss_cancelled_event') return { data: null, error: { message: `Fake database: unknown function "${name}"` } }
      const events = tables.calendar_events!
      const target = events.rows.find((event) => event.id === args.target_event_id && event.status === 'cancelled')
      const removed = target ? events.rows.filter((event) => event.status === 'cancelled' && seriesKey(event) === seriesKey(target)) : []
      events.rows = events.rows.filter((event) => !removed.includes(event))
      events.onDelete?.(removed)
      return { data: removed.length > 0, error: null }
    },
    channel: createFakeChannel,
    removeChannel: async () => 'ok' as const,
  }

  // The fake covers a strict subset of the client API; this is the one place that claims otherwise.
  return client as unknown as DbClient
}

let singleton: DbClient | null = null

/** The session-wide fake client: one workspace shared by every composable, like the real singleton. */
export function getFakeClient(): DbClient {
  singleton ??= createFakeClient()
  return singleton
}

/** Test-only: drops the singleton so the next call reseeds. */
export function __resetFakeClientForTests(): void {
  singleton = null
}
