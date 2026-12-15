import { describe, expect, it } from 'vitest'
import { withGoogleAccount } from '~/entities/calendar/helpers/google-account-link'

const read = (link: string) => {
  const url = new URL(link)
  return {
    page: `${url.origin}${url.pathname}`,
    email: url.searchParams.get('Email'),
    continue: url.searchParams.get('continue'),
  }
}

describe('withGoogleAccount', () => {
  it('sends a Meet link through the Google account chooser for the account the event belongs to', () => {
    expect(read(withGoogleAccount('https://meet.google.com/abc-defg-hij', 'work@acme.com'))).toEqual({
      page: 'https://accounts.google.com/AccountChooser',
      email: 'work@acme.com',
      continue: 'https://meet.google.com/abc-defg-hij?authuser=work%40acme.com',
    })
  })

  it('does the same for the original event and keeps the rest of its link', () => {
    expect(read(withGoogleAccount('https://www.google.com/calendar/event?eid=abc123', 'work@acme.com'))).toEqual({
      page: 'https://accounts.google.com/AccountChooser',
      email: 'work@acme.com',
      continue: 'https://www.google.com/calendar/event?eid=abc123&authuser=work%40acme.com',
    })
    expect(read(withGoogleAccount('https://calendar.google.com/calendar/event?eid=abc123', 'work@acme.com')).continue)
      .toBe('https://calendar.google.com/calendar/event?eid=abc123&authuser=work%40acme.com')
  })

  it('replaces an account already named in the link', () => {
    expect(read(withGoogleAccount('https://meet.google.com/abc-defg-hij?authuser=0', 'work@acme.com')).continue)
      .toBe('https://meet.google.com/abc-defg-hij?authuser=work%40acme.com')
  })

  it('leaves links to other services alone', () => {
    const zoom = 'https://us02web.zoom.us/j/123?pwd=x'
    const search = 'https://www.google.com/search?q=planify'
    const lookAlike = 'https://meet.google.com.evil.io/abc'

    expect(withGoogleAccount(zoom, 'work@acme.com')).toBe(zoom)
    expect(withGoogleAccount(search, 'work@acme.com')).toBe(search)
    expect(withGoogleAccount(lookAlike, 'work@acme.com')).toBe(lookAlike)
  })

  it('returns the link unchanged when the account is unknown or the link is not usable', () => {
    const meet = 'https://meet.google.com/abc-defg-hij'

    expect(withGoogleAccount(meet, undefined)).toBe(meet)
    expect(withGoogleAccount(meet, null)).toBe(meet)
    expect(withGoogleAccount(meet, '')).toBe(meet)
    expect(withGoogleAccount(meet, 'not-an-email')).toBe(meet)
    expect(withGoogleAccount('http://meet.google.com/abc', 'work@acme.com')).toBe('http://meet.google.com/abc')
    expect(withGoogleAccount('not a link', 'work@acme.com')).toBe('not a link')
  })
})
