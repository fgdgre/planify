import { createAdminClient, ensureFreshAccessToken } from './google.ts'
import { HttpError } from './http.ts'
import { type Guest, guestsOf, normalizeGoogleEvent, recurringEventIds } from './google-event.ts'
import { type StoredOccurrence, checkMissingEvents, pairMovedOccurrences } from './google-reconcile.ts'
import { rememberNewSeries } from './google-series.ts'

export const SYNC_WINDOW_PAST_DAYS = 30
export const SYNC_WINDOW_FUTURE_DAYS = 90
const UPDATE_CHUNK = 200
const UNIQUE_VIOLATION = '23505'

const ensure = (error: { message: string } | null) => {
  if (error) throw new HttpError(500, 'db_error', error.message)
}

export function syncWindow(now = Date.now()) {
  return {
    timeMin: new Date(now - SYNC_WINDOW_PAST_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    timeMax: new Date(now + SYNC_WINDOW_FUTURE_DAYS * 24 * 60 * 60 * 1000).toISOString(),
  }
}

export async function syncAccountEvents(googleAccountId: string, ownerUserId: string) {
  const admin = createAdminClient()

  const { data: calendars, error: calendarsError } = await admin
    .from('google_calendars')
    .select('calendar_id')
    .eq('google_account_id', googleAccountId)
    .eq('selected', true)

  if (calendarsError) {
    throw new HttpError(500, 'db_error', calendarsError.message)
  }

  const { accessToken, account } = await ensureFreshAccessToken(googleAccountId, ownerUserId)
  const { timeMin, timeMax } = syncWindow()

  async function settleMissingEvents(calendarId: string, items: any[], fetchEvent: (id: string) => Promise<Response>) {
    const { data, error } = await admin
      .from('calendar_events')
      .select('id, external_event_id, status, start_at, recurring_event_id')
      .eq('google_account_id', googleAccountId)
      .eq('calendar_id', calendarId)
      .gt('end_at', timeMin)
      .lt('start_at', timeMax)

    ensure(error)

    const stored = data ?? []
    const googleIds = new Set(items.map((event) => event.id))
    const missing = stored.filter((row) => row.status !== 'cancelled' && !googleIds.has(row.external_event_id))
    if (!missing.length) return []

    const moved = await keepMovedRows(calendarId, missing, items, new Set(stored.map((row) => row.external_event_id)))
    const rowIds = new Map(missing.filter((row) => !moved.has(row.id)).map((row) => [row.external_event_id, row.id]))
    const { cancelled, alive } = await checkMissingEvents([...rowIds.keys()], fetchEvent)

    cancelledRowIds.push(...cancelled.map((id) => rowIds.get(id)!))
    return alive
  }

  async function keepMovedRows(calendarId: string, missing: StoredOccurrence[], items: any[], storedIds: Set<string>) {
    const moved = new Set<string>()
    const pairs = pairMovedOccurrences(missing, items.filter((event) => !storedIds.has(event.id)), Date.now())

    for (const { rowId, from, to } of pairs) {
      const { error } = await admin
        .from('calendar_events')
        .update({ external_event_id: to })
        .eq('id', rowId)
        .eq('external_event_id', from)

      if (error?.code === UNIQUE_VIOLATION) continue
      ensure(error)
      moved.add(rowId)
    }

    return moved
  }

  const authorized = { headers: { Authorization: `Bearer ${accessToken}` } }
  const allRows: any[] = []
  const guestLists: { calendar_id: string; external_event_id: string; guests: Guest[] }[] = []
  const cancelledRowIds: string[] = []

  for (const calendar of calendars ?? []) {
    const eventsUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar.calendar_id)}/events`
    const params = new URLSearchParams({
      timeMin,
      timeMax,
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '2500',
    })

    const response = await fetch(`${eventsUrl}?${params.toString()}`, authorized)
    const json = await response.json()

    if (!response.ok) {
      throw new HttpError(502, 'google_sync_failed', `Failed syncing ${calendar.calendar_id}: ${JSON.stringify(json)}`)
    }

    const items = Array.isArray(json.items) ? json.items : []

    try {
      await rememberNewSeries(admin, accessToken, account.id, calendar.calendar_id, recurringEventIds(items))
    } catch (error) {
      console.error('[edge] series lookup failed:', error instanceof Error ? error.message : 'unknown error')
    }

    const stillThere = json.nextPageToken ? [] : await settleMissingEvents(calendar.calendar_id, items, (id) =>
      fetch(`${eventsUrl}/${encodeURIComponent(id)}`, authorized))

    for (const event of [...items, ...stillThere]) {
      const normalized = normalizeGoogleEvent(event)

      if (!normalized.start_at || !normalized.end_at) {
        continue
      }

      allRows.push({
        user_id: account.user_id,
        google_account_id: account.id,
        calendar_id: calendar.calendar_id,
        external_event_id: event.id,
        ...normalized,
        synced_at: new Date().toISOString(),
      })

      const guests = guestsOf(event)
      if (guests) guestLists.push({ calendar_id: calendar.calendar_id, external_event_id: event.id, guests })
    }
  }

  if (allRows.length) {
    const { error: upsertError } = await admin
      .from('calendar_events')
      .upsert(allRows, {
        onConflict: 'google_account_id,calendar_id,external_event_id',
      })

    ensure(upsertError)
  }

  for (let start = 0; start < guestLists.length; start += UPDATE_CHUNK) {
    const { error: guestsError } = await admin.rpc('replace_event_guests', {
      account: account.id,
      events: guestLists.slice(start, start + UPDATE_CHUNK),
    })

    ensure(guestsError)
  }

  for (let start = 0; start < cancelledRowIds.length; start += UPDATE_CHUNK) {
    const { error: cancelError } = await admin
      .from('calendar_events')
      .update({ status: 'cancelled' })
      .in('id', cancelledRowIds.slice(start, start + UPDATE_CHUNK))

    ensure(cancelError)
  }

  if (calendars?.length) {
    const { error: stampError } = await admin
      .from('google_calendars')
      .update({ last_synced_at: new Date().toISOString() })
      .eq('google_account_id', googleAccountId)
      .in('calendar_id', calendars.map((calendar) => calendar.calendar_id))

    if (stampError) {
      throw new HttpError(500, 'db_error', stampError.message)
    }
  }

  return { synced: allRows.length, timeMin, timeMax }
}
