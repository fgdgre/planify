import { describe, expect, it } from 'vitest'
import {
  ANALYTICS_EVENTS,
  ANALYTICS_PAGES,
  ANALYTICS_PROPERTIES,
  CONTEXT_PROPERTIES,
  MAX_PROPERTY_LENGTH,
  TRACKED_ELEMENTS,
  TRACKED_SECTIONS,
  USER_PROPERTIES,
} from '@shared/lib/analytics/config'
import { pageOf, pickEventProps, pickUserProps, scrubText } from '@shared/lib/analytics/sanitize'
import { ROUTES } from '@shared/constants/routes'

const SNAKE_CASE = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/

describe('analytics config', () => {
  it('names every event, property, element and section in snake_case', () => {
    const names = [
      ...Object.keys(ANALYTICS_EVENTS),
      ...Object.keys(ANALYTICS_PROPERTIES),
      ...Object.keys(TRACKED_ELEMENTS),
      ...TRACKED_SECTIONS,
      ...USER_PROPERTIES,
    ]

    expect(names.filter((name) => !SNAKE_CASE.test(name))).toEqual([])
  })

  it('lets events use only properties that are declared', () => {
    const declared = new Set(Object.keys(ANALYTICS_PROPERTIES))
    const used = [...CONTEXT_PROPERTIES, ...Object.values(ANALYTICS_EVENTS).flat()]

    expect(used.filter((name) => !declared.has(name))).toEqual([])
  })

  it('maps tracked elements only to click events that exist', () => {
    const events = new Set(Object.keys(ANALYTICS_EVENTS))

    expect(Object.values(TRACKED_ELEMENTS).filter((event) => !events.has(event))).toEqual([])
  })

  it('describes every route of the app except the demo', () => {
    const missing = Object.values(ROUTES).filter((path) => !(path in ANALYTICS_PAGES))

    expect(missing).toEqual([])
  })
})

describe('pageOf', () => {
  it('returns the configured feature and page name for a known path', () => {
    expect(pageOf('/app/calendar')).toEqual({ feature: 'calendar', page: 'calendar', page_path: '/app/calendar' })
  })

  it('ignores a trailing slash', () => {
    expect(pageOf('/features/meeting-notes/')).toEqual({
      feature: 'marketing',
      page: 'feature_meeting_notes',
      page_path: '/features/meeting-notes',
    })
  })

  it('reports an unknown path without inventing a page for it', () => {
    expect(pageOf('/nope')).toEqual({ feature: 'unknown', page: 'unknown', page_path: '/nope' })
  })
})

describe('pickEventProps', () => {
  it('keeps the properties the event declares and the shared context ones', () => {
    const props = pickEventProps('cta_click', { name: 'hero_signup', section: 'hero', page: 'home', feature: 'landing' })

    expect(props).toEqual({ name: 'hero_signup', section: 'hero', page: 'home', feature: 'landing' })
  })

  it('drops properties the event does not declare', () => {
    const props = pickEventProps('page_view', { page: 'home', endpoint: 'rest/v1/notes', email: 'a@b.co' })

    expect(props).toEqual({ page: 'home' })
  })

  it('drops values of the wrong type, empty strings, null and objects', () => {
    const props = pickEventProps('request_error', {
      endpoint: 'rest/v1/notes',
      status_code: '500',
      error_code: null,
      error_message: { nested: true },
      method: '',
    })

    expect(props).toEqual({ endpoint: 'rest/v1/notes' })
  })

  it('cuts long text to the limit', () => {
    const props = pickEventProps('request_error', { error_message: 'x'.repeat(MAX_PROPERTY_LENGTH + 50) })

    expect((props.error_message as string).length).toBe(MAX_PROPERTY_LENGTH)
  })

  it('removes email addresses and ids from text', () => {
    const props = pickEventProps('request_error', {
      error_message: 'Email address "jane.doe+x@example.com" is invalid for 6f1c2a9e-1b2c-4d3e-8f90-123456789abc',
    })

    expect(props.error_message).toBe('Email address "[email]" is invalid for [id]')
  })
})

describe('scrubText', () => {
  it('leaves ordinary text alone', () => {
    expect(scrubText('Invalid login credentials')).toBe('Invalid login credentials')
  })
})

describe('pickUserProps', () => {
  it('keeps only the user properties on the list', () => {
    expect(pickUserProps({ initial_source: 'campaign', first_name: 'Jane', initial_utm_source: 'newsletter' })).toEqual({
      initial_source: 'campaign',
      initial_utm_source: 'newsletter',
    })
  })
})
