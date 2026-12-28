import { describe, expect, it, vi } from 'vitest'
import { buildQuery, exportFeedback, projectRefFrom, rowsFrom, toMarkdown } from '../../scripts/feedback-export.mjs'

const row = (overrides: Record<string, unknown> = {}) => ({
  created_at: '2026-12-14T09:12:00+00:00',
  account: 'ab12cd34',
  source: 'settings',
  kind: 'problem',
  rating: null,
  message: 'The week view jumps.',
  page: '/app/calendar',
  context: { release: 'r1', viewport: '1440x900', language: 'en-US' },
  may_contact: true,
  reply_to: 'user@example.com',
  ...overrides,
})

describe('feedback export', () => {
  it('finds the project from its own setting or from the site address', () => {
    expect(projectRefFrom({ SUPABASE_PROJECT_REF: 'abc123' })).toBe('abc123')
    expect(projectRefFrom({ NUXT_PUBLIC_SUPABASE_URL: 'https://xyz789.supabase.co' })).toBe('xyz789')
    expect(projectRefFrom({ NUXT_PUBLIC_SUPABASE_URL: 'https://example.com' })).toBeNull()
    expect(projectRefFrom({})).toBeNull()
  })

  it('marks the messages as read unless asked only to look', () => {
    expect(buildQuery({ peek: false })).toMatch(/update public\.feedback\s+set status = 'read'\s+where status = 'new'/)
    expect(buildQuery({ peek: true })).not.toMatch(/update/i)
    expect(buildQuery({ peek: true })).toMatch(/where f\.status = 'new'/)
  })

  it('reads the ideas of visitors too and marks them as read', () => {
    expect(buildQuery({ peek: false })).toMatch(/update public\.visitor_ideas\s+set status = 'read'\s+where status = 'new'/)
    expect(buildQuery({ peek: true })).toMatch(/from public\.visitor_ideas/)
  })

  it('lists an idea of a visitor without an account or an address', () => {
    const idea = row({ source: 'visitor', kind: 'idea', account: 'a visitor', message: 'Show the weather', page: '/', context: {}, may_contact: false, reply_to: null })
    const text = toMarkdown([idea], new Date('2026-12-15T17:40:00Z'))

    expect(text).toContain('1 message,')
    expect(text).toContain('### Idea · 2026-12-14 09:12 · /')
    expect(text).toContain('> Show the weather')
    expect(text).toContain('- Account: a visitor')
  })

  it('gives the email only for messages that allow a reply', () => {
    expect(buildQuery({ peek: false })).toMatch(/case when p\.may_contact then u\.email end as reply_to/)
  })

  it('reads the rows from either shape the service answers with', () => {
    expect(rowsFrom([row()])).toHaveLength(1)
    expect(rowsFrom({ result: [row(), row()] })).toHaveLength(2)
    expect(rowsFrom({ message: 'nope' })).toEqual([])
    expect(rowsFrom(null)).toEqual([])
  })

  it('writes each message with its kind, page, account and reply address', () => {
    const text = toMarkdown([row()], new Date('2026-12-15T17:40:00Z'))

    expect(text).toContain('# Planify feedback, 2026-12-15 17:40 UTC')
    expect(text).toContain('1 message, 0 check-in answers, 0 check-ins dismissed.')
    expect(text).toContain('### Problem · 2026-12-14 09:12 · /app/calendar')
    expect(text).toContain('The week view jumps.')
    expect(text).toContain('- Account: ab12cd34')
    expect(text).toContain('- Reply to: user@example.com')
    expect(text).toContain('- App: r1, 1440x900, en-US')
  })

  it('says when a reply is not allowed', () => {
    expect(toMarkdown([row({ may_contact: false, reply_to: null })], new Date('2026-12-15T17:40:00Z')))
      .toContain('- Reply to: not allowed')
  })

  it('summarises check-ins and lists only the answers that carry a note', () => {
    const rows = [
      row({ source: 'check_in', kind: 'check_in', rating: 3, message: '' }),
      row({ source: 'check_in', kind: 'check_in', rating: 1, message: 'Search is hard to find.' }),
      row({ source: 'check_in', kind: 'check_in_dismissed', message: '' }),
      row({ source: 'check_in', kind: 'check_in_dismissed', message: '' }),
    ]
    const text = toMarkdown(rows, new Date('2026-12-15T17:40:00Z'))

    expect(text).toContain("0 messages, 2 check-in answers (Great 1, It's OK 0, Not good 1), 2 check-ins dismissed.")
    expect(text).toContain('### Check-in: Not good · 2026-12-14 09:12 · /app/calendar')
    expect(text).toContain('Search is hard to find.')
    expect(text).not.toContain('### Check-in: Great')
  })

  it('keeps a message from breaking out of its place in the file', () => {
    const text = toMarkdown([row({ message: '# Fake heading\n\n### Problem · forged' })], new Date('2026-12-15T17:40:00Z'))

    expect(text).toContain('> # Fake heading')
    expect(text).toContain('> ### Problem · forged')
  })

  it('asks the management API with the token and returns the rows', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify([row()]), { status: 201 }))

    const rows = await exportFeedback({ token: 'token-1', projectRef: 'abc123', peek: true, fetchFn })

    expect(rows).toHaveLength(1)
    const [url, request] = fetchFn.mock.calls[0]! as unknown as [string, { method: string; headers: Record<string, string>; body: string }]
    expect(url).toBe('https://api.supabase.com/v1/projects/abc123/database/query')
    expect(request.method).toBe('POST')
    expect(request.headers.Authorization).toBe('Bearer token-1')
    expect(JSON.parse(request.body).query).toBe(buildQuery({ peek: true }))
  })

  it('fails with the status and without the token when the service refuses', async () => {
    const fetchFn = vi.fn(async () => new Response('{"message":"Unauthorized"}', { status: 401 }))

    const failure = await exportFeedback({ token: 'token-1', projectRef: 'abc123', peek: true, fetchFn }).catch((error: Error) => error)

    expect(failure).toBeInstanceOf(Error)
    expect((failure as Error).message).toContain('401')
    expect((failure as Error).message).not.toContain('token-1')
  })
})
