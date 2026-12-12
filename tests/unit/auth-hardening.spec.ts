import { describe, expect, it } from 'vitest'
import { isRecoverySession, RECOVERY_SESSION_MAX_AGE_SECONDS } from '@features/auth/lib/recovery-session'
import { NEW_PASSWORD_RULES } from '@features/auth/lib/password-rules'
import { safeRedirectPath } from '@shared/lib/safe-redirect'
import { isHttpsUrl, sanitizeHtml } from '@shared/lib/html/sanitize'
import { validateField } from '@shared/lib/validation'
// @ts-expect-error plain .mjs build script, no type declarations
import { supabaseConnectSources } from '../../scripts/csp-inline-hashes.mjs'

const NOW_MS = 1_800_000_000_000
const NOW_SECONDS = NOW_MS / 1000

const base64Url = (value: unknown) =>
  btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const tokenWith = (payload: unknown) => `${base64Url({ alg: 'HS256' })}.${base64Url(payload)}.signature`

describe('isRecoverySession', () => {
  it('accepts a session that a recovery link created recently', () => {
    const token = tokenWith({ sub: 'u1', amr: [{ method: 'recovery', timestamp: NOW_SECONDS - 120 }] })

    expect(isRecoverySession(token, NOW_MS)).toBe(true)
  })

  it('rejects a session created by password or OAuth sign-in', () => {
    expect(isRecoverySession(tokenWith({ amr: [{ method: 'password', timestamp: NOW_SECONDS - 10 }] }), NOW_MS)).toBe(false)
    expect(isRecoverySession(tokenWith({ amr: [{ method: 'oauth', timestamp: NOW_SECONDS - 10 }] }), NOW_MS)).toBe(false)
  })

  it('rejects a recovery session older than the allowed window', () => {
    const token = tokenWith({ amr: [{ method: 'recovery', timestamp: NOW_SECONDS - RECOVERY_SESSION_MAX_AGE_SECONDS - 1 }] })

    expect(isRecoverySession(token, NOW_MS)).toBe(false)
  })

  it('rejects missing, malformed and claim-less tokens', () => {
    expect(isRecoverySession(null, NOW_MS)).toBe(false)
    expect(isRecoverySession('', NOW_MS)).toBe(false)
    expect(isRecoverySession('not-a-jwt', NOW_MS)).toBe(false)
    expect(isRecoverySession('a.%%%.c', NOW_MS)).toBe(false)
    expect(isRecoverySession(tokenWith({ sub: 'u1' }), NOW_MS)).toBe(false)
    expect(isRecoverySession(tokenWith({ amr: ['recovery'] }), NOW_MS)).toBe(false)
    expect(isRecoverySession(tokenWith({ amr: [{ method: 'recovery' }] }), NOW_MS)).toBe(false)
  })
})

describe('NEW_PASSWORD_RULES', () => {
  it.each(['a', '1234567', 'abcdefgh', '12345678'])('rejects %s', (password) => {
    expect(validateField(password, NEW_PASSWORD_RULES).success).toBe(false)
  })

  it.each(['abcdefg1', 'correct horse!', ' leading1'])('accepts %s', (password) => {
    expect(validateField(password, NEW_PASSWORD_RULES).success).toBe(true)
  })
})

describe('safeRedirectPath', () => {
  it.each(['/app', '/app/calendar?noteId=1', '/app/settings#accounts'])('keeps the same-site path %s', (path) => {
    expect(safeRedirectPath(path, '/app')).toBe(path)
  })

  it.each([
    'https://example.org',
    '//example.org',
    '/\\example.org',
    '\\\\example.org',
    'javascript:alert(1)',
    'app/calendar',
    '/app\\..\\x',
    '/app\nSet-Cookie: x=1',
    '',
  ])('falls back for %j', (value) => {
    expect(safeRedirectPath(value, '/app')).toBe('/app')
  })

  it('falls back for non-string values', () => {
    expect(safeRedirectPath(undefined, '/app')).toBe('/app')
    expect(safeRedirectPath(['/a', '/b'], '/app')).toBe('/app')
  })
})

describe('sanitizeHtml', () => {
  const TAGS = ['p', 'a', 'b']

  it('forces target and rel on every link, whatever the author set', () => {
    const html = sanitizeHtml('<p><a href="https://example.org" target="_self" rel="opener">x</a></p>', TAGS)

    expect(html).toContain('href="https://example.org"')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer nofollow"')
    expect(html).not.toContain('_self')
  })

  it('drops script URLs, relative URLs and event handlers', () => {
    const html = sanitizeHtml(
      '<a href="javascript:alert(1)">a</a><a href="/app/settings?x=1">b</a><a href="data:text/html,x">c</a><b onclick="x()">d</b>',
      TAGS,
    )

    expect(html).not.toContain('javascript:')
    expect(html).not.toContain('/app/settings')
    expect(html).not.toContain('data:')
    expect(html).not.toContain('onclick')
    expect(html).not.toContain('target=')
  })

  it('removes tags outside the allow-list but keeps their text', () => {
    const html = sanitizeHtml('<p>ok</p><img src=x onerror=alert(1)><script>alert(1)</script><iframe></iframe>', TAGS)

    expect(html).toBe('<p>ok</p>')
  })

  it('keeps mailto and tel links', () => {
    const html = sanitizeHtml('<a href="mailto:a@example.org">m</a><a href="tel:+100">t</a>', TAGS)

    expect(html).toContain('href="mailto:a@example.org"')
    expect(html).toContain('href="tel:+100"')
  })
})

describe('isHttpsUrl', () => {
  it('accepts only absolute https URLs', () => {
    expect(isHttpsUrl('https://calendar.google.com/event?eid=1')).toBe(true)
    expect(isHttpsUrl('http://example.org')).toBe(false)
    expect(isHttpsUrl('javascript:alert(1)')).toBe(false)
    expect(isHttpsUrl('/relative')).toBe(false)
    expect(isHttpsUrl(null)).toBe(false)
  })
})

describe('supabaseConnectSources', () => {
  it('pins the project origin for HTTP and websocket', () => {
    expect(supabaseConnectSources('https://abcdefgh.supabase.co')).toBe(
      'https://abcdefgh.supabase.co wss://abcdefgh.supabase.co',
    )
    expect(supabaseConnectSources('http://127.0.0.1:54321/')).toBe('http://127.0.0.1:54321 ws://127.0.0.1:54321')
  })

  it('falls back to the Supabase wildcard when the URL is missing or invalid', () => {
    expect(supabaseConnectSources(undefined)).toBe('https://*.supabase.co wss://*.supabase.co')
    expect(supabaseConnectSources('not a url')).toBe('https://*.supabase.co wss://*.supabase.co')
  })
})
