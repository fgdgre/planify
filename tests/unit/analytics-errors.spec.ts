import { describe, expect, it, vi } from 'vitest'
import { createErrorLimiter, createErrorReporter, describeError, scrubUrl } from '@shared/lib/analytics/errors'
import { ERROR_TRACKING } from '@shared/lib/analytics/config'

describe('describeError', () => {
  it('reads the name and message of an error', () => {
    expect(describeError(new TypeError('x is not a function'))).toEqual({
      error_name: 'TypeError',
      error_message: 'x is not a function',
    })
  })

  it('copes with values that are not errors', () => {
    expect(describeError('plain text')).toEqual({ error_name: 'Error', error_message: 'plain text' })
    expect(describeError(undefined)).toEqual({ error_name: 'Error', error_message: 'Unknown error' })
  })
})

describe('scrubUrl', () => {
  it('drops the query and the fragment', () => {
    expect(scrubUrl('https://x.supabase.co/rest/v1/notes?email=eq.jane@example.com#a')).toBe('https://x.supabase.co/rest/v1/notes')
  })

  it('leaves a value that is not a web address alone', () => {
    expect(scrubUrl('not a url')).toBe('not a url')
  })
})

describe('createErrorLimiter', () => {
  it('lets each distinct error through once', () => {
    const allow = createErrorLimiter()

    expect(allow('TypeError: a')).toBe(true)
    expect(allow('TypeError: a')).toBe(false)
    expect(allow('TypeError: b')).toBe(true)
  })

  it('stops after the limit of one page load', () => {
    const allow = createErrorLimiter()
    const results = Array.from({ length: ERROR_TRACKING.maxReportsPerPageLoad + 5 }, (_, i) => allow(`Error: ${i}`))

    expect(results.filter(Boolean)).toHaveLength(ERROR_TRACKING.maxReportsPerPageLoad)
  })
})

describe('createErrorReporter', () => {
  const fakeSentry = () => ({
    init: vi.fn(),
    captureException: vi.fn(),
    setUser: vi.fn(),
    getDefaultIntegrations: vi.fn(() => [{ name: 'GlobalHandlers' }, { name: 'BrowserSession' }, { name: 'Breadcrumbs' }]),
  })

  const options = { dsn: 'https://key@o1.ingest.de.sentry.io/2', environment: 'production', release: 'abc123' }

  it('does nothing and loads nothing without a DSN', async () => {
    const load = vi.fn()
    const reporter = createErrorReporter({ ...options, dsn: '' }, load as never)

    reporter.start()
    reporter.capture(new Error('boom'))

    expect(load).not.toHaveBeenCalled()
  })

  it('starts Sentry for errors only: no personal data, no session pings, no tracing', async () => {
    const sentry = fakeSentry()
    const reporter = createErrorReporter(options, (async () => sentry) as never)

    reporter.start()
    await vi.waitFor(() => expect(sentry.init).toHaveBeenCalled())
    const config = sentry.init.mock.calls[0][0]

    expect(config).toMatchObject({
      dsn: options.dsn,
      environment: 'production',
      release: 'abc123',
      dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
      defaultIntegrations: false,
      ignoreErrors: [...ERROR_TRACKING.ignoredMessages],
      denyUrls: [...ERROR_TRACKING.ignoredScriptUrls],
    })
    expect(config.integrations.map((integration: { name: string }) => integration.name)).toEqual(['GlobalHandlers', 'Breadcrumbs'])
    expect(config).not.toHaveProperty('tracesSampleRate')
    expect(config).not.toHaveProperty('replaysSessionSampleRate')
  })

  it('holds errors caught while Sentry loads and reports them afterwards', async () => {
    const sentry = fakeSentry()
    const reporter = createErrorReporter(options, (async () => sentry) as never)
    const early = new Error('early')

    reporter.start()
    reporter.capture(early)
    expect(reporter.isReady()).toBe(false)
    await vi.waitFor(() => expect(sentry.captureException).toHaveBeenCalledWith(early))

    expect(reporter.isReady()).toBe(true)
  })

  it('drops repeats and everything over the page limit before sending', async () => {
    const sentry = fakeSentry()
    const reporter = createErrorReporter(options, (async () => sentry) as never)
    reporter.start()
    await vi.waitFor(() => expect(sentry.init).toHaveBeenCalled())
    const { beforeSend } = sentry.init.mock.calls[0][0]
    const event = (value: string) => ({ exception: { values: [{ type: 'TypeError', value }] } })

    expect(beforeSend(event('a'))).not.toBeNull()
    expect(beforeSend(event('a'))).toBeNull()
  })

  it('reports nothing once stopped, before or after Sentry has loaded', async () => {
    const early = fakeSentry()
    const earlyLoad = vi.fn(async () => early)
    const stoppedEarly = createErrorReporter(options, earlyLoad as never)
    stoppedEarly.capture(new Error('held'))
    stoppedEarly.stop()
    stoppedEarly.start()
    stoppedEarly.capture(new Error('late'))

    const sentry = fakeSentry()
    const stoppedLate = createErrorReporter(options, (async () => sentry) as never)
    stoppedLate.start()
    await vi.waitFor(() => expect(sentry.init).toHaveBeenCalled())
    const { beforeSend } = sentry.init.mock.calls[0][0]
    stoppedLate.stop()
    stoppedLate.capture(new Error('after stop'))

    expect(earlyLoad).not.toHaveBeenCalled()
    expect(early.captureException).not.toHaveBeenCalled()
    expect(sentry.captureException).not.toHaveBeenCalled()
    expect(beforeSend({ exception: { values: [{ type: 'TypeError', value: 'caught by Sentry itself' }] } })).toBeNull()
  })

  it('removes the query string from the page address of a report', async () => {
    const sentry = fakeSentry()
    const reporter = createErrorReporter(options, (async () => sentry) as never)
    reporter.start()
    await vi.waitFor(() => expect(sentry.init).toHaveBeenCalled())
    const { beforeSend } = sentry.init.mock.calls[0][0]

    const sent = beforeSend({ message: 'boom', request: { url: 'https://planify.app/app?google_code=secret' } })

    expect(sent.request.url).toBe('https://planify.app/app')
  })

  it('removes email addresses from the text of a report', async () => {
    const sentry = fakeSentry()
    const reporter = createErrorReporter(options, (async () => sentry) as never)
    reporter.start()
    await vi.waitFor(() => expect(sentry.init).toHaveBeenCalled())
    const { beforeSend } = sentry.init.mock.calls[0][0]

    const sent = beforeSend({
      message: 'No account for jane@example.com',
      exception: { values: [{ type: 'Error', value: 'jane@example.com is already registered' }] },
    })

    expect(sent.message).toBe('No account for [email]')
    expect(sent.exception.values[0].value).toBe('[email] is already registered')
  })

  it('removes query strings from the request breadcrumbs', async () => {
    const sentry = fakeSentry()
    const reporter = createErrorReporter(options, (async () => sentry) as never)
    reporter.start()
    await vi.waitFor(() => expect(sentry.init).toHaveBeenCalled())
    const { beforeBreadcrumb } = sentry.init.mock.calls[0][0]

    const crumb = beforeBreadcrumb({ category: 'fetch', data: { url: 'https://x.supabase.co/rest/v1/notes?title=eq.Secret', method: 'GET' } })
    const move = beforeBreadcrumb({ category: 'navigation', data: { from: '/login?redirectTo=%2Fapp', to: '/app?google_code=secret' } })

    expect(crumb.data.url).toBe('https://x.supabase.co/rest/v1/notes')
    expect(move.data).toEqual({ from: '/login', to: '/app' })
  })

  it('tags errors with the user id only', async () => {
    const sentry = fakeSentry()
    const reporter = createErrorReporter(options, (async () => sentry) as never)

    reporter.start()
    reporter.setUser('user-1')
    await vi.waitFor(() => expect(sentry.setUser).toHaveBeenCalledWith({ id: 'user-1' }))

    reporter.setUser(null)
    expect(sentry.setUser).toHaveBeenLastCalledWith(null)
  })

  it('goes quiet when Sentry cannot be loaded', async () => {
    const load = vi.fn(async () => {
      throw new Error('blocked')
    })
    const reporter = createErrorReporter(options, load as never)

    reporter.start()
    await vi.waitFor(() => expect(load).toHaveBeenCalled())
    await Promise.resolve()

    expect(() => reporter.capture(new Error('later'))).not.toThrow()
  })
})
