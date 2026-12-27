const isHttpsUrl = (value: unknown): value is string => {
  if (typeof value !== 'string') return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

export function googleMeetingUrl(event: any): string | null {
  if (isHttpsUrl(event.hangoutLink)) return event.hangoutLink

  const entryPoints = event.conferenceData?.entryPoints
  if (!Array.isArray(entryPoints)) return null

  const video = entryPoints.find((entry: any) => entry?.entryPointType === 'video' && isHttpsUrl(entry.uri))
  return video ? video.uri : null
}

export function recurrenceRuleOf(event: any): string | null {
  if (!Array.isArray(event?.recurrence)) return null

  const rule = event.recurrence.find((line: unknown) => typeof line === 'string' && line.toUpperCase().startsWith('RRULE:'))
  return typeof rule === 'string' ? rule : null
}

export function recurringEventIds(events: any[]): string[] {
  const ids = new Set<string>()

  for (const event of events) {
    if (typeof event?.recurringEventId === 'string' && event.recurringEventId) ids.add(event.recurringEventId)
  }

  return [...ids]
}

export function ownResponse(event: any): string | null {
  if (!Array.isArray(event?.attendees)) return null

  const status = event.attendees.find((attendee: any) => attendee?.self)?.responseStatus
  return typeof status === 'string' ? status : null
}

const GUESTS_PER_EVENT = 100
const NAME_LENGTH = 200
const EMAIL_LENGTH = 320
const RESPONSES = ['needsAction', 'accepted', 'declined', 'tentative']

export type Guest = { email: string; name: string | null; response: string | null }

export function guestsOf(event: any): Guest[] | null {
  if (event?.attendeesOmitted) return null
  if (!Array.isArray(event?.attendees)) return []

  const guests = new Map<string, Guest>()

  for (const attendee of event.attendees) {
    if (guests.size === GUESTS_PER_EVENT) break
    if (typeof attendee?.email !== 'string' || attendee.resource) continue

    const email = attendee.email.trim().toLowerCase()
    if (email.length < 3 || email.length > EMAIL_LENGTH || guests.has(email)) continue

    const name = typeof attendee.displayName === 'string' ? attendee.displayName.trim().slice(0, NAME_LENGTH) : ''
    guests.set(email, { email, name: name || null, response: RESPONSES.includes(attendee.responseStatus) ? attendee.responseStatus : null })
  }

  return [...guests.values()]
}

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
    response_status: ownResponse(event),
    recurring_event_id: typeof event.recurringEventId === 'string' && event.recurringEventId ? event.recurringEventId : null,
    organizer_email: event.organizer?.email ?? null,
    organizer_name: event.organizer?.displayName ?? event.creator?.displayName ?? null,
    creator_email: event.creator?.email ?? null,
    ical_uid: typeof event.iCalUID === 'string' && event.iCalUID ? event.iCalUID : null,
    html_link: event.htmlLink ?? null,
    meeting_url: googleMeetingUrl(event),
    etag: event.etag ?? null,
    updated_at_google: event.updated ?? null,
  }
}
