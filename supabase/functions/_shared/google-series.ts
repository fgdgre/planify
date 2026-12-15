import { recurrenceRuleOf } from './google-event.ts'
import { HttpError } from './http.ts'

export const SERIES_LOOKUP_CHUNK = 100
export const SERIES_FETCH_LIMIT = 40
const SERIES_GONE_STATUSES = [403, 404, 410]

type SeriesRow = {
  google_account_id: string
  calendar_id: string
  recurring_event_id: string
  recurrence_rule: string | null
}

type SeriesStore = {
  from: (table: string) => any
}

export async function rememberNewSeries(
  admin: SeriesStore,
  accessToken: string,
  googleAccountId: string,
  calendarId: string,
  seriesIds: string[],
) {
  const known = new Set<string>()

  for (let start = 0; start < seriesIds.length; start += SERIES_LOOKUP_CHUNK) {
    const { data, error } = await admin
      .from('calendar_event_series')
      .select('recurring_event_id')
      .eq('google_account_id', googleAccountId)
      .eq('calendar_id', calendarId)
      .in('recurring_event_id', seriesIds.slice(start, start + SERIES_LOOKUP_CHUNK))

    if (error) {
      throw new HttpError(500, 'db_error', error.message)
    }

    for (const row of data ?? []) known.add(row.recurring_event_id)
  }

  const missing = seriesIds.filter((id) => !known.has(id)).slice(0, SERIES_FETCH_LIMIT)
  const rows: SeriesRow[] = []

  for (const seriesId of missing) {
    let response: Response

    try {
      response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(seriesId)}?fields=recurrence`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      )
    } catch {
      continue
    }

    if (response.ok) {
      rows.push({
        google_account_id: googleAccountId,
        calendar_id: calendarId,
        recurring_event_id: seriesId,
        recurrence_rule: recurrenceRuleOf(await response.json()),
      })
      continue
    }

    await response.body?.cancel()

    if (SERIES_GONE_STATUSES.includes(response.status)) {
      rows.push({ google_account_id: googleAccountId, calendar_id: calendarId, recurring_event_id: seriesId, recurrence_rule: null })
    }
  }

  if (!rows.length) return rows

  const { error } = await admin
    .from('calendar_event_series')
    .upsert(rows, { onConflict: 'google_account_id,calendar_id,recurring_event_id', ignoreDuplicates: true })

  if (error) {
    throw new HttpError(500, 'db_error', error.message)
  }

  return rows
}
