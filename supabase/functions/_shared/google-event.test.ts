import { assertEquals } from 'jsr:@std/assert@1'
import { googleMeetingUrl, guestsOf, normalizeGoogleEvent, recurrenceRuleOf, recurringEventIds } from './google-event.ts'

const baseEvent = {
  id: 'g1',
  summary: 'Standup',
  start: { dateTime: '2026-12-11T09:00:00Z' },
  end: { dateTime: '2026-12-11T09:15:00Z' },
}

Deno.test('normalizeGoogleEvent stores the hangoutLink as meeting_url', () => {
  const row = normalizeGoogleEvent({
    ...baseEvent,
    hangoutLink: 'https://meet.google.com/abc-defg-hij',
    conferenceData: {
      entryPoints: [{ entryPointType: 'video', uri: 'https://meet.google.com/other-link' }],
    },
  })
  assertEquals(row.meeting_url, 'https://meet.google.com/abc-defg-hij')
})

Deno.test('googleMeetingUrl falls back to the first https video entry point', () => {
  assertEquals(
    googleMeetingUrl({
      conferenceData: {
        entryPoints: [
          { entryPointType: 'phone', uri: 'tel:+1-555-0100' },
          { entryPointType: 'video', uri: 'http://insecure.example.com/room' },
          { entryPointType: 'video', uri: 'https://us02web.zoom.us/j/123' },
          { entryPointType: 'video', uri: 'https://later.example.com/room' },
        ],
      },
    }),
    'https://us02web.zoom.us/j/123',
  )
})

Deno.test('googleMeetingUrl ignores a non-https hangoutLink', () => {
  assertEquals(
    googleMeetingUrl({
      hangoutLink: 'http://meet.google.com/abc',
      conferenceData: { entryPoints: [{ entryPointType: 'video', uri: 'https://meet.google.com/abc' }] },
    }),
    'https://meet.google.com/abc',
  )
})

Deno.test('normalizeGoogleEvent clears meeting_url when the event has no video link', () => {
  assertEquals(normalizeGoogleEvent(baseEvent).meeting_url, null)
  assertEquals(
    normalizeGoogleEvent({
      ...baseEvent,
      conferenceData: { entryPoints: [{ entryPointType: 'phone', uri: 'tel:+1-555-0100' }] },
    }).meeting_url,
    null,
  )
  assertEquals(normalizeGoogleEvent({ ...baseEvent, conferenceData: { entryPoints: 'bad' } }).meeting_url, null)
})

Deno.test('normalizeGoogleEvent keeps the series id of a repeating occurrence', () => {
  assertEquals(normalizeGoogleEvent({ ...baseEvent, recurringEventId: 'series1' }).recurring_event_id, 'series1')
  assertEquals(normalizeGoogleEvent(baseEvent).recurring_event_id, null)
  assertEquals(normalizeGoogleEvent({ ...baseEvent, recurringEventId: '' }).recurring_event_id, null)
  assertEquals(normalizeGoogleEvent({ ...baseEvent, recurringEventId: 42 }).recurring_event_id, null)
})

Deno.test('recurringEventIds lists each series once', () => {
  assertEquals(
    recurringEventIds([
      { id: 'a_1', recurringEventId: 'a' },
      { id: 'a_2', recurringEventId: 'a' },
      { id: 'single' },
      { id: 'b_1', recurringEventId: 'b' },
      null,
    ]),
    ['a', 'b'],
  )
})

Deno.test('recurrenceRuleOf picks the RRULE line of the parent event', () => {
  assertEquals(
    recurrenceRuleOf({ recurrence: ['EXDATE;TZID=Europe/Kyiv:20261224T090000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE'] }),
    'RRULE:FREQ=WEEKLY;BYDAY=MO,WE',
  )
  assertEquals(recurrenceRuleOf({ recurrence: ['RDATE;VALUE=DATE:20261224'] }), null)
  assertEquals(recurrenceRuleOf({ recurrence: 'RRULE:FREQ=DAILY' }), null)
  assertEquals(recurrenceRuleOf({}), null)
  assertEquals(recurrenceRuleOf(null), null)
})

Deno.test('normalizeGoogleEvent keeps the answer of the calendar owner', () => {
  const attendees = [{ email: 'boss@t.test', responseStatus: 'accepted' }, { email: 'me@t.test', self: true, responseStatus: 'declined' }]

  assertEquals(normalizeGoogleEvent({ ...baseEvent, attendees }).response_status, 'declined')
  assertEquals(normalizeGoogleEvent({ ...baseEvent, attendees: attendees.slice(0, 1) }).response_status, null)
  assertEquals(normalizeGoogleEvent(baseEvent).response_status, null)
})

Deno.test('normalizeGoogleEvent keeps the id a meeting has in every calendar', () => {
  assertEquals(normalizeGoogleEvent({ ...baseEvent, iCalUID: 'abc@google.com' }).ical_uid, 'abc@google.com')
  assertEquals(normalizeGoogleEvent(baseEvent).ical_uid, null)
})

Deno.test('guestsOf keeps people with their answer, without rooms and broken entries', () => {
  const attendees = [
    { email: 'Priya@Partner.example', displayName: ' Priya Shah ', responseStatus: 'accepted' },
    { email: 'priya@partner.example', responseStatus: 'declined' },
    { email: 'room-2@resource.calendar.google.com', resource: true },
    { email: 'tom@partner.example', displayName: 'x'.repeat(300), responseStatus: 'something new' },
    { displayName: 'No address' },
    null,
  ]

  assertEquals(guestsOf({ attendees }), [
    { email: 'priya@partner.example', name: 'Priya Shah', response: 'accepted' },
    { email: 'tom@partner.example', name: 'x'.repeat(200), response: null },
  ])
  assertEquals(guestsOf({}), [])
})

Deno.test('guestsOf stores at most 100 people', () => {
  const attendees = Array.from({ length: 150 }, (_, n) => ({ email: `p${n}@partner.example` }))

  assertEquals(guestsOf({ attendees })?.length, 100)
})

Deno.test('guestsOf says nothing when Google left the list out', () => {
  assertEquals(guestsOf({ attendeesOmitted: true, attendees: [{ email: 'me@partner.example', self: true }] }), null)
})
