export const CHECK_LIMIT = 300
const CHECKS_AT_ONCE = 10
const GONE_STATUSES = [404, 410]
const FARTHEST_MOVE_MS = 3.5 * 24 * 60 * 60 * 1000
const CONTINUED_SERIES = /_R\d{8}(?:T\d{6}Z?)?$/

export type StoredOccurrence = {
  id: string
  external_event_id: string
  start_at: string
  recurring_event_id: string | null
}

export type MovedOccurrence = { rowId: string; from: string; to: string }

const seriesOf = (id: string) => id.replace(CONTINUED_SERIES, '')

const startOf = (event: any) => Date.parse(event.start?.dateTime ?? `${event.start?.date}T00:00:00.000Z`)

export function pairMovedOccurrences(missing: StoredOccurrence[], fresh: any[], now: number): MovedOccurrence[] {
  const candidates = missing
    .filter((row) => row.recurring_event_id && Date.parse(row.start_at) >= now)
    .flatMap((row) =>
      fresh
        .filter((event) => event.recurringEventId && seriesOf(event.recurringEventId) === seriesOf(row.recurring_event_id!))
        .map((event) => ({ row, event, distance: Math.abs(startOf(event) - Date.parse(row.start_at)) })),
    )
    .filter(({ distance }) => distance <= FARTHEST_MOVE_MS)
    .sort((left, right) => left.distance - right.distance || Date.parse(left.row.start_at) - Date.parse(right.row.start_at))

  const usedRows = new Set<string>()
  const usedEvents = new Set<string>()
  const pairs: MovedOccurrence[] = []

  for (const { row, event } of candidates) {
    if (usedRows.has(row.id) || usedEvents.has(event.id)) continue
    usedRows.add(row.id)
    usedEvents.add(event.id)
    pairs.push({ rowId: row.id, from: row.external_event_id, to: event.id })
  }

  return pairs
}

const checkOne = async (id: string, fetchEvent: (id: string) => Promise<Response>) => {
  try {
    const response = await fetchEvent(id)

    if (!response.ok) {
      await response.body?.cancel()
      return GONE_STATUSES.includes(response.status) ? ({ id, event: null } as const) : null
    }

    const event = await response.json()
    return { id, event: event.status === 'cancelled' ? null : event }
  } catch {
    return null
  }
}

export async function checkMissingEvents(ids: string[], fetchEvent: (id: string) => Promise<Response>) {
  const cancelled: string[] = []
  const alive: any[] = []
  const checked = ids.slice(0, CHECK_LIMIT)

  for (let start = 0; start < checked.length; start += CHECKS_AT_ONCE) {
    const answers = await Promise.all(checked.slice(start, start + CHECKS_AT_ONCE).map((id) => checkOne(id, fetchEvent)))

    for (const answer of answers) {
      if (!answer) continue
      if (answer.event) alive.push(answer.event)
      else cancelled.push(answer.id)
    }
  }

  return { cancelled, alive }
}
