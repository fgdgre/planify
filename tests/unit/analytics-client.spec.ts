import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  __resetAnalyticsForTests,
  flushAnalytics,
  flushRequestSummary,
  identifyUser,
  isAutomatedVisitor,
  isLocalHost,
  recordRequest,
  resetUser,
  resolveAnalyticsMode,
  startAnalytics,
  stopAnalytics,
  track,
  type AnalyticsTransport,
} from '@shared/lib/analytics/client'
import { createAmplitudeTransport } from '@shared/lib/analytics/amplitude-transport'
import { EVENT_BUDGET } from '@shared/lib/analytics/config'

const fakeTransport = () => ({ track: vi.fn(), identify: vi.fn(), reset: vi.fn(), flush: vi.fn(), stop: vi.fn() }) satisfies AnalyticsTransport

beforeEach(() => __resetAnalyticsForTests())

describe('resolveAnalyticsMode', () => {
  const visitor = { apiKey: 'key', isDev: false, isDemo: false, isAutomated: false, isLocal: false, isInternal: false }

  it('sends to Amplitude only for a real visitor of a build that has a key', () => {
    expect(resolveAnalyticsMode(visitor)).toBe('amplitude')
  })

  it('stays off without a key, in the demo and for automated browsers', () => {
    expect(resolveAnalyticsMode({ ...visitor, apiKey: '' })).toBe('off')
    expect(resolveAnalyticsMode({ ...visitor, isDemo: true })).toBe('off')
    expect(resolveAnalyticsMode({ ...visitor, isAutomated: true })).toBe('off')
  })

  it('never sends from a local address, even from a build that has a key', () => {
    expect(resolveAnalyticsMode({ ...visitor, isLocal: true })).toBe('off')
  })

  it('stays off in a browser of the team, but still prints to the console in development', () => {
    expect(resolveAnalyticsMode({ ...visitor, isInternal: true })).toBe('off')
    expect(resolveAnalyticsMode({ ...visitor, isInternal: true, isDev: true })).toBe('console')
  })

  it('prints to the console in development and never sends', () => {
    expect(resolveAnalyticsMode({ ...visitor, isDev: true })).toBe('console')
    expect(resolveAnalyticsMode({ ...visitor, isDev: true, isDemo: true })).toBe('off')
  })
})

describe('isLocalHost', () => {
  it('recognises addresses of this computer', () => {
    expect(isLocalHost('localhost')).toBe(true)
    expect(isLocalHost('127.0.0.1')).toBe(true)
    expect(isLocalHost('[::1]')).toBe(true)
    expect(isLocalHost('app.localhost')).toBe(true)
  })

  it('treats a deployed site as not local', () => {
    expect(isLocalHost('planiifyy.netlify.app')).toBe(false)
    expect(isLocalHost('localhost.example.org')).toBe(false)
  })
})

describe('isAutomatedVisitor', () => {
  it('recognises driven browsers and crawlers', () => {
    expect(isAutomatedVisitor({ webdriver: true, userAgent: 'Mozilla/5.0 Chrome/131' })).toBe(true)
    expect(isAutomatedVisitor({ userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' })).toBe(true)
    expect(isAutomatedVisitor({ userAgent: 'Mozilla/5.0 HeadlessChrome/131' })).toBe(true)
  })

  it('lets an ordinary browser through', () => {
    expect(isAutomatedVisitor({ webdriver: false, userAgent: 'Mozilla/5.0 (Macintosh) Safari/605.1.15' })).toBe(false)
  })
})

describe('stopAnalytics', () => {
  it('sends nothing more and tells the transport to drop what it holds', () => {
    const transport = fakeTransport()
    startAnalytics({ transport, context: () => ({ page: 'home' }) })
    track('page_view')

    stopAnalytics()
    track('section_view', { section: 'hero' })
    identifyUser('user-1')

    expect(transport.stop).toHaveBeenCalledTimes(1)
    expect(transport.track).toHaveBeenCalledTimes(1)
    expect(transport.identify).not.toHaveBeenCalled()
  })

  it('drops events that were waiting for the start', () => {
    const transport = fakeTransport()
    track('page_view')

    stopAnalytics()
    startAnalytics({ transport, context: () => ({}) })
    track('section_view', { section: 'hero' })

    expect(transport.track).not.toHaveBeenCalled()
  })
})

describe('track', () => {
  it('sends the event with the shared context and only declared properties', () => {
    const transport = fakeTransport()
    startAnalytics({ transport, context: () => ({ page: 'home', feature: 'landing', source: 'direct' }) })

    track('section_view', { section: 'hero', email: 'a@b.co' } as never)

    expect(transport.track).toHaveBeenCalledWith('section_view', {
      page: 'home',
      feature: 'landing',
      source: 'direct',
      section: 'hero',
    })
  })

  it('keeps events tracked before the start and sends them in order', () => {
    const transport = fakeTransport()

    track('page_view')
    track('section_view', { section: 'hero' })
    startAnalytics({ transport, context: () => ({ page: 'home' }) })

    expect(transport.track.mock.calls.map(([event]) => event)).toEqual(['page_view', 'section_view'])
  })

  it('sends nothing when started without a transport', () => {
    track('page_view')
    startAnalytics({ transport: null, context: () => ({}) })
    track('page_view')

    expect(() => flushAnalytics()).not.toThrow()
  })

  it('never throws when the transport or the context fails', () => {
    const transport = fakeTransport()
    transport.track.mockImplementation(() => {
      throw new Error('transport broke')
    })
    startAnalytics({
      transport,
      context: () => {
        throw new Error('context broke')
      },
    })

    expect(() => track('page_view')).not.toThrow()
  })

  it('stops sending after the budget of one page load', () => {
    const transport = fakeTransport()
    startAnalytics({ transport, context: () => ({}) })

    for (let i = 0; i < EVENT_BUDGET.maxEventsPerPageLoad + 25; i++) track('page_view')

    expect(transport.track).toHaveBeenCalledTimes(EVENT_BUDGET.maxEventsPerPageLoad)
  })

  it('adds the last clicked call to action to the events that follow', () => {
    const transport = fakeTransport()
    startAnalytics({ transport, context: () => ({ page: 'home' }) })

    track('cta_click', { name: 'hero_signup', section: 'hero' })
    track('page_view')

    expect(transport.track).toHaveBeenLastCalledWith('page_view', { page: 'home', last_cta: 'hero_signup' })
  })
})

describe('users', () => {
  it('identifies a user with the listed properties only', () => {
    const transport = fakeTransport()
    startAnalytics({ transport, context: () => ({}) })

    identifyUser('user-1', { initial_source: 'campaign', first_name: 'Jane' } as never)

    expect(transport.identify).toHaveBeenCalledWith('user-1', { initial_source: 'campaign' })
  })

  it('forgets the user and the last call to action on reset', () => {
    const transport = fakeTransport()
    startAnalytics({ transport, context: () => ({}) })
    track('cta_click', { name: 'hero_signup' })

    resetUser()
    track('page_view')

    expect(transport.reset).toHaveBeenCalledTimes(1)
    expect(transport.track).toHaveBeenLastCalledWith('page_view', {})
  })
})

describe('requests', () => {
  it('turns recorded requests into events and a summary', () => {
    const transport = fakeTransport()
    startAnalytics({ transport, context: () => ({ page: 'notes' }) })

    recordRequest({ endpoint: 'rest/v1/notes', method: 'GET', status: 200 })
    recordRequest({ endpoint: 'rest/v1/notes', method: 'POST', status: 201 })
    flushRequestSummary()

    expect(transport.track.mock.calls).toEqual([
      ['request_success', { page: 'notes', endpoint: 'rest/v1/notes', method: 'POST', status_code: 201 }],
      ['requests_summary', { page: 'notes', read_success_count: 1, suppressed_error_count: 0 }],
    ])
  })
})

describe('amplitude transport', () => {
  const fakeSdk = () => {
    const identifyCalls: Array<[string, string]> = []
    class Identify {
      setOnce(key: string, value: string) {
        identifyCalls.push([key, value])
        return this
      }
    }
    return {
      identifyCalls,
      sdk: {
        init: vi.fn(),
        track: vi.fn(),
        identify: vi.fn(),
        setUserId: vi.fn(),
        setOptOut: vi.fn(),
        reset: vi.fn(),
        flush: vi.fn(),
        setTransport: vi.fn(),
        Identify,
      },
    }
  }

  it('loads the SDK on first use and starts it cookieless, with automatic events off', async () => {
    const { sdk } = fakeSdk()
    const load = vi.fn(async () => sdk)
    const transport = createAmplitudeTransport({ apiKey: 'key', serverZone: 'EU' }, load as never)

    expect(load).not.toHaveBeenCalled()
    transport.track('page_view', { page: 'home' })
    await vi.waitFor(() => expect(sdk.track).toHaveBeenCalled())

    expect(load).toHaveBeenCalledTimes(1)
    expect(sdk.init).toHaveBeenCalledWith('key', undefined, {
      serverZone: 'EU',
      identityStorage: 'none',
      autocapture: false,
      remoteConfig: { fetchRemoteConfig: false },
      enableDiagnostics: false,
      logLevel: 0,
      trackingOptions: { ipAddress: false },
      storageProvider: expect.any(Object),
    })
    expect(sdk.track).toHaveBeenCalledWith('page_view', { page: 'home' })
  })

  it('keeps events waiting to be sent in memory, never in browser storage', async () => {
    const { sdk } = fakeSdk()
    const transport = createAmplitudeTransport({ apiKey: 'key', serverZone: 'EU' }, (async () => sdk) as never)
    localStorage.clear()

    transport.track('page_view', {})
    await vi.waitFor(() => expect(sdk.init).toHaveBeenCalled())
    const storage = sdk.init.mock.calls[0]![2].storageProvider

    expect(await storage.isEnabled()).toBe(true)
    await storage.set('unsent', [{ event_type: 'page_view' }])
    expect(await storage.get('unsent')).toEqual([{ event_type: 'page_view' }])
    expect(await storage.getRaw('unsent')).toBe('[{"event_type":"page_view"}]')
    expect(localStorage.length).toBe(0)

    await storage.remove('unsent')
    expect(await storage.get('unsent')).toBeUndefined()
    await storage.set('unsent', [])
    await storage.reset()
    expect(await storage.get('unsent')).toBeUndefined()
  })

  it('drops waiting events and loads nothing once stopped', async () => {
    const { sdk } = fakeSdk()
    let finishLoading: (loaded: unknown) => void = () => {}
    const load = vi.fn(() => new Promise((resolve) => (finishLoading = resolve)))
    const transport = createAmplitudeTransport({ apiKey: 'key', serverZone: 'US' }, load as never)

    transport.track('page_view', {})
    transport.stop()
    finishLoading(sdk)
    await Promise.resolve()
    await Promise.resolve()
    transport.track('section_view', {})

    expect(sdk.track).not.toHaveBeenCalled()
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('tells a loaded SDK to stop sending', async () => {
    const { sdk } = fakeSdk()
    const transport = createAmplitudeTransport({ apiKey: 'key', serverZone: 'US' }, (async () => sdk) as never)
    transport.track('page_view', {})
    await vi.waitFor(() => expect(sdk.track).toHaveBeenCalledTimes(1))

    transport.stop()
    transport.track('section_view', {})

    expect(sdk.setOptOut).toHaveBeenCalledWith(true)
    expect(sdk.track).toHaveBeenCalledTimes(1)
  })

  it('sends to a custom address when one is set', async () => {
    const { sdk } = fakeSdk()
    const transport = createAmplitudeTransport({ apiKey: 'key', serverZone: 'US', serverUrl: '/collect' }, (async () => sdk) as never)

    transport.track('page_view', {})
    await vi.waitFor(() => expect(sdk.init).toHaveBeenCalled())

    expect(sdk.init.mock.calls[0][2]).toMatchObject({ serverZone: 'US', serverUrl: '/collect' })
  })

  it('replays calls made while the SDK was loading, in order', async () => {
    const { sdk, identifyCalls } = fakeSdk()
    const order: string[] = []
    sdk.track.mockImplementation((event: string) => order.push(event))
    sdk.setUserId.mockImplementation(() => order.push('setUserId'))
    const transport = createAmplitudeTransport({ apiKey: 'key', serverZone: 'EU' }, (async () => sdk) as never)

    transport.track('page_view', {})
    transport.identify('user-1', { initial_source: 'campaign' })
    transport.track('login_success', {})
    await vi.waitFor(() => expect(order).toHaveLength(3))

    expect(order).toEqual(['page_view', 'setUserId', 'login_success'])
    expect(sdk.setUserId).toHaveBeenCalledWith('user-1')
    expect(identifyCalls).toEqual([['initial_source', 'campaign']])
  })

  it('switches to a beacon when flushing so events survive leaving the page', async () => {
    const { sdk } = fakeSdk()
    const transport = createAmplitudeTransport({ apiKey: 'key', serverZone: 'EU' }, (async () => sdk) as never)

    transport.track('page_view', {})
    await vi.waitFor(() => expect(sdk.track).toHaveBeenCalled())
    transport.flush()

    expect(sdk.setTransport).toHaveBeenCalledWith('beacon')
    expect(sdk.flush).toHaveBeenCalled()
  })

  it('goes quiet when the SDK cannot be loaded', async () => {
    const load = vi.fn(async () => {
      throw new Error('blocked')
    })
    const transport = createAmplitudeTransport({ apiKey: 'key', serverZone: 'EU' }, load as never)

    transport.track('page_view', {})
    await vi.waitFor(() => expect(load).toHaveBeenCalled())
    await Promise.resolve()

    expect(() => transport.track('page_view', {})).not.toThrow()
    expect(load).toHaveBeenCalledTimes(1)
  })
})
