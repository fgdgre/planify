import { createAdminClient, ensureFreshAccessToken } from './google.ts'
import { HttpError } from './http.ts'

export const SYNC_WINDOW_PAST_DAYS = 30
export const SYNC_WINDOW_FUTURE_DAYS = 90

export function normalizeGoogleEvent(event: any) {
  const startDateTime = event.start?.dateTime ?? null
  const endDateTime = event.end?.dateTime ?? null
  const startDate = event.start?.date ?? null
  const endDate = event.end?.date ?? null

  const allDay = Boolean(startDate && !startDateTime)

  return {
    title: event.summary ?? '(No title)',
    description: event.description ?? null,
    location: event.location ?? null,
    start_at: allDay ? `${startDate}T00:00:00.000Z` : startDateTime,
    end_at: allDay ? `${endDate}T00:00:00.000Z` : endDateTime,
    all_day: allDay,
    status: event.status ?? 'confirmed',
    organizer_email: event.organizer?.email ?? null,
    organizer_name: event.organizer?.displayName ?? event.creator?.displayName ?? null,
    creator_email: event.creator?.email ?? null,
    html_link: event.htmlLink ?? null,
    etag: event.etag ?? null,
    updated_at_google: event.updated ?? null,
  }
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

  const allRows: any[] = []
  const completeCalendars = new Map<string, Set<string>>()

  for (const calendar of calendars ?? []) {
    const params = new URLSearchParams({
      timeMin,
      timeMax,
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '2500',
    })

    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar.calendar_id)}/events?${params.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    )

    const json = await response.json()

    if (!response.ok) {
      throw new HttpError(502, 'google_sync_failed', `Failed syncing ${calendar.calendar_id}: ${JSON.stringify(json)}`)
    }

    const items = Array.isArray(json.items) ? json.items : []

    if (!json.nextPageToken) {
      completeCalendars.set(calendar.calendar_id, new Set(items.map((event: any) => event.id)))
    }

    for (const event of items) {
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
    }
  }

  if (allRows.length) {
    const { error: upsertError } = await admin
      .from('calendar_events')
      .upsert(allRows, {
        onConflict: 'google_account_id,calendar_id,external_event_id',
      })

    if (upsertError) {
      throw new HttpError(500, 'db_error', upsertError.message)
    }
  }

  for (const [calendarId, googleIds] of completeCalendars) {
    const { data: stored, error: storedError } = await admin
      .from('calendar_events')
      .select('id, external_event_id, status')
      .eq('google_account_id', googleAccountId)
      .eq('calendar_id', calendarId)
      .gt('end_at', timeMin)
      .lt('start_at', timeMax)

    if (storedError) {
      throw new HttpError(500, 'db_error', storedError.message)
    }

    const cancelledIds = (stored ?? [])
      .filter((row) => row.status !== 'cancelled' && !googleIds.has(row.external_event_id))
      .map((row) => row.id)

    for (let start = 0; start < cancelledIds.length; start += 200) {
      const { error: cancelError } = await admin
        .from('calendar_events')
        .update({ status: 'cancelled' })
        .in('id', cancelledIds.slice(start, start + 200))

      if (cancelError) {
        throw new HttpError(500, 'db_error', cancelError.message)
      }
    }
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
