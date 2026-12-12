import { assertEquals } from 'jsr:@std/assert@1'
import { googleMeetingUrl, normalizeGoogleEvent } from './google-event.ts'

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
