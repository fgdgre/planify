import { describe, expect, it } from 'vitest'
import { findMeetingLink } from '~/entities/calendar/helpers/meeting-link'

describe('findMeetingLink', () => {
  it('finds a Google Meet link in the location', () => {
    expect(findMeetingLink({ location: 'https://meet.google.com/abc-defg-hij' }))
      .toEqual({ url: 'https://meet.google.com/abc-defg-hij', label: 'Google Meet' })
  })

  it('finds a Zoom link inside description HTML and drops trailing punctuation', () => {
    const description = '<p>Agenda first.</p><a href="https://us02web.zoom.us/j/123?pwd=x&amp;a=1">https://us02web.zoom.us/j/123?pwd=x&amp;a=1</a>.'
    expect(findMeetingLink({ description })).toEqual({ url: 'https://us02web.zoom.us/j/123?pwd=x&a=1', label: 'Zoom' })
  })

  it('prefers the location over the description', () => {
    expect(findMeetingLink({
      location: 'https://teams.microsoft.com/l/meetup-join/1',
      description: 'https://meet.google.com/zzz-zzzz-zzz',
    })?.label).toBe('Teams')
  })

  it('ignores ordinary links, look-alike hosts and plain http', () => {
    expect(findMeetingLink({ location: 'Office, room 2', description: 'See https://docs.google.com/doc' })).toBeNull()
    expect(findMeetingLink({ location: 'https://meet.google.com.evil.io/abc' })).toBeNull()
    expect(findMeetingLink({ location: 'https://notzoom.us/j/1' })).toBeNull()
    expect(findMeetingLink({ location: 'http://meet.google.com/abc' })).toBeNull()
  })

  it('returns null when the event has neither field', () => {
    expect(findMeetingLink({})).toBeNull()
  })

  it('prefers the stored meeting_url over location and description', () => {
    expect(findMeetingLink({
      meeting_url: 'https://meet.google.com/abc-defg-hij',
      location: 'https://us02web.zoom.us/j/123',
      description: 'https://teams.microsoft.com/l/meetup-join/1',
    })).toEqual({ url: 'https://meet.google.com/abc-defg-hij', label: 'Google Meet' })
  })

  it('labels a stored link on an unknown host as a generic meeting', () => {
    expect(findMeetingLink({ meeting_url: 'https://video.example.com/room/42' }))
      .toEqual({ url: 'https://video.example.com/room/42', label: 'meeting' })
  })

  it('falls back to location and description when meeting_url is missing or unusable', () => {
    expect(findMeetingLink({ meeting_url: null, location: 'https://meet.google.com/abc-defg-hij' })?.label)
      .toBe('Google Meet')
    expect(findMeetingLink({ meeting_url: '', description: 'https://us02web.zoom.us/j/1' })?.label).toBe('Zoom')
    expect(findMeetingLink({ meeting_url: 'http://meet.google.com/abc', location: 'https://us02web.zoom.us/j/1' })?.label)
      .toBe('Zoom')
    expect(findMeetingLink({ meeting_url: 'not a url' })).toBeNull()
  })
})
