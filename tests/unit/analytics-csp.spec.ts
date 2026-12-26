import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain .mjs build script, no type declarations
import { analyticsConnectSources, applyInlineScriptHashes } from '../../scripts/csp-inline-hashes.mjs'

const DSN = 'https://publickey@o123.ingest.de.sentry.io/456'

describe('analyticsConnectSources', () => {
  it('allows nothing when neither service is configured', () => {
    expect(analyticsConnectSources({})).toBe('')
    expect(analyticsConnectSources({ amplitudeServerZone: 'EU', amplitudeApiKey: '', sentryDsn: '' })).toBe('')
  })

  it('allows the Amplitude host of the chosen region, US by default', () => {
    expect(analyticsConnectSources({ amplitudeApiKey: 'key' })).toBe('https://api2.amplitude.com')
    expect(analyticsConnectSources({ amplitudeApiKey: 'key', amplitudeServerZone: '' })).toBe('https://api2.amplitude.com')
    expect(analyticsConnectSources({ amplitudeApiKey: 'key', amplitudeServerZone: 'eu' })).toBe('https://api.eu.amplitude.com')
  })

  it('allows a custom Amplitude address instead, and nothing extra when it is on the site itself', () => {
    expect(analyticsConnectSources({ amplitudeApiKey: 'key', amplitudeServerUrl: 'https://collect.example.org/2/httpapi' })).toBe(
      'https://collect.example.org',
    )
    expect(analyticsConnectSources({ amplitudeApiKey: 'key', amplitudeServerUrl: '/collect' })).toBe('')
  })

  it('allows the Sentry host named in the DSN', () => {
    expect(analyticsConnectSources({ sentryDsn: DSN })).toBe('https://o123.ingest.de.sentry.io')
    expect(analyticsConnectSources({ sentryDsn: 'not a dsn' })).toBe('')
  })

  it('lists both hosts when both services are configured', () => {
    expect(analyticsConnectSources({ amplitudeApiKey: 'key', sentryDsn: DSN })).toBe(
      'https://api2.amplitude.com https://o123.ingest.de.sentry.io',
    )
  })
})

describe('applyInlineScriptHashes', () => {
  const build = (analytics: Record<string, string>, captchaSiteKey = '') => {
    const dir = mkdtempSync(join(tmpdir(), 'csp-'))
    writeFileSync(join(dir, '_headers'), readFileSync('public/_headers', 'utf8'))
    writeFileSync(join(dir, 'index.html'), '<html><script>window.__NUXT__={}</script></html>')
    return applyInlineScriptHashes(dir, { supabaseUrl: 'https://abcdefgh.supabase.co', analytics, captchaSiteKey }).then(() =>
      readFileSync(join(dir, '_headers'), 'utf8'),
    )
  }

  it('writes the analytics hosts into connect-src', async () => {
    const headers = await build({ amplitudeApiKey: 'key', sentryDsn: DSN })

    expect(headers).toContain(
      "connect-src 'self' https://abcdefgh.supabase.co wss://abcdefgh.supabase.co https://api2.amplitude.com https://o123.ingest.de.sentry.io;",
    )
    expect(headers).not.toContain('__ANALYTICS_CONNECT_SRC__')
  })

  it('lets Cloudflare in only when a captcha key is set', async () => {
    const off = await build({})
    expect(off).not.toMatch(/cloudflare|__CAPTCHA/)
    expect(off).toContain("frame-src 'self';")

    const on = await build({}, 'site-key')
    expect(on).toMatch(/script-src 'self' 'sha256-[^']+' https:\/\/challenges\.cloudflare\.com;/)
    expect(on).toContain("frame-src 'self' https://challenges.cloudflare.com;")
    expect(on).not.toContain('__CAPTCHA')
  })

  it('leaves connect-src closed to analytics when nothing is configured', async () => {
    const headers = await build({})

    expect(headers).toContain("connect-src 'self' https://abcdefgh.supabase.co wss://abcdefgh.supabase.co;")
    expect(headers).not.toMatch(/amplitude|sentry/)
  })
})
