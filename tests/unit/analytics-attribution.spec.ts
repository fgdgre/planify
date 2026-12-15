import { describe, expect, it } from 'vitest'
import { parseStoredAttribution, readAttribution, toInitialUserProps } from '@shared/lib/analytics/attribution'

const visit = (overrides: Partial<Parameters<typeof readAttribution>[0]> = {}) =>
  readAttribution({ search: '', referrer: '', hostname: 'planify.app', pathname: '/', ...overrides })

describe('readAttribution', () => {
  it('calls a visit with no tags and no referrer direct', () => {
    expect(visit()).toEqual({ source: 'direct', landing_page: '/' })
  })

  it('remembers which page the visit started on', () => {
    expect(visit({ pathname: '/login/' }).landing_page).toBe('/login')
  })

  it('reads campaign tags and calls the visit a campaign', () => {
    const attribution = visit({
      search: '?utm_source=instagram&utm_medium=paid_social&utm_campaign=launch&utm_content=video_a&utm_term=calendar',
    })

    expect(attribution).toEqual({
      source: 'campaign',
      utm_source: 'instagram',
      utm_medium: 'paid_social',
      utm_campaign: 'launch',
      utm_content: 'video_a',
      utm_term: 'calendar',
      landing_page: '/',
    })
  })

  it('names the ad platform from a click id without keeping the id', () => {
    const attribution = visit({ search: '?fbclid=AbC123' })

    expect(attribution).toEqual({ source: 'campaign', ad_platform: 'meta', landing_page: '/' })
    expect(JSON.stringify(attribution)).not.toContain('AbC123')
  })

  it('calls a visit from a search engine organic search', () => {
    expect(visit({ referrer: 'https://www.google.com/' })).toEqual({
      source: 'organic_search',
      referrer_domain: 'www.google.com',
      landing_page: '/',
    })
  })

  it('calls a visit from another site a referral and keeps only its domain', () => {
    const attribution = visit({ referrer: 'https://news.example.org/thread/42?user=jane' })

    expect(attribution).toEqual({ source: 'referral', referrer_domain: 'news.example.org', landing_page: '/' })
  })

  it('ignores a referrer from the site itself', () => {
    expect(visit({ referrer: 'https://planify.app/login' })).toEqual({ source: 'direct', landing_page: '/' })
  })

  it('ignores a referrer that is only a sign-in redirect', () => {
    const attribution = visit({ referrer: 'https://accounts.google.com/', ignoredReferrers: ['accounts.google.com'] })

    expect(attribution).toEqual({ source: 'direct', landing_page: '/' })
  })

  it('ignores a referrer that is not a web address', () => {
    expect(visit({ referrer: 'not a url' })).toEqual({ source: 'direct', landing_page: '/' })
  })
})

describe('toInitialUserProps', () => {
  it('prefixes every value with initial_', () => {
    expect(toInitialUserProps({ source: 'campaign', utm_source: 'instagram', landing_page: '/' })).toEqual({
      initial_source: 'campaign',
      initial_utm_source: 'instagram',
      initial_landing_page: '/',
    })
  })
})

describe('parseStoredAttribution', () => {
  it('returns the saved values it knows', () => {
    const stored = { source: 'campaign', utm_source: 'instagram', landing_page: '/', role: 'admin', utm_medium: 7 }

    expect(parseStoredAttribution(stored)).toEqual({ source: 'campaign', utm_source: 'instagram', landing_page: '/' })
  })

  it('returns null when nothing usable was saved', () => {
    expect(parseStoredAttribution(undefined)).toBeNull()
    expect(parseStoredAttribution('campaign')).toBeNull()
    expect(parseStoredAttribution({ role: 'admin' })).toBeNull()
  })
})
