import { beforeEach, describe, expect, it, vi } from 'vitest'

const createBrowserClient = vi.fn(() => ({ auth: {} }))
vi.mock('@supabase/ssr', () => ({ createBrowserClient }))

const runtimeConfig = () => ({
  public: {
    supabaseUrl: 'https://abcdefgh.supabase.co',
    supabaseAnonKey: 'anon-key',
  },
})
vi.stubGlobal('useRuntimeConfig', runtimeConfig)

const { useDb, onDbClientCreated, __resetDbClientForTests } = await import('@shared/api/supabase/client')
const { __resetAnalyticsForTests, startAnalytics } = await import('@shared/lib/analytics/client')

describe('useDb', () => {
  beforeEach(() => {
    __resetDbClientForTests()
    createBrowserClient.mockClear()
  })

  it('does not create a client until first use', () => {
    expect(createBrowserClient).not.toHaveBeenCalled()
  })

  it('creates a single client with session-compatible options', () => {
    const first = useDb()
    const second = useDb()

    expect(first).toBe(second)
    expect(createBrowserClient).toHaveBeenCalledTimes(1)
    expect(createBrowserClient).toHaveBeenCalledWith('https://abcdefgh.supabase.co', 'anon-key', {
      auth: { flowType: 'pkce' },
      cookieOptions: {
        name: 'sb-abcdefgh-auth-token',
        maxAge: 60 * 60 * 8,
        sameSite: 'lax',
        secure: true,
      },
      isSingleton: true,
      global: { fetch: expect.any(Function) },
    })
  })

  it('reports every request the client makes to analytics', async () => {
    const transport = { track: vi.fn(), identify: vi.fn(), reset: vi.fn(), flush: vi.fn() }
    __resetAnalyticsForTests()
    startAnalytics({ transport, context: () => ({}) })
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 201 })))

    useDb()
    const options = createBrowserClient.mock.calls[0] as unknown as [string, string, { global: { fetch: typeof fetch } }]
    const response = await options[2].global.fetch('https://abcdefgh.supabase.co/rest/v1/notes?select=*', { method: 'POST' })

    expect(response.status).toBe(201)
    expect(transport.track).toHaveBeenCalledWith('request_success', { endpoint: 'rest/v1/notes', method: 'POST', status_code: 201 })
    vi.unstubAllGlobals()
    vi.stubGlobal('useRuntimeConfig', runtimeConfig)
  })
})

describe('onDbClientCreated', () => {
  beforeEach(() => {
    __resetDbClientForTests()
  })

  it('runs callbacks registered before creation once, when the client is created', () => {
    const callback = vi.fn()
    onDbClientCreated(callback)
    expect(callback).not.toHaveBeenCalled()

    const client = useDb()
    useDb()

    expect(callback).toHaveBeenCalledTimes(1)
    expect(callback).toHaveBeenCalledWith(client)
  })

  it('runs callbacks registered after creation immediately and only once', () => {
    const client = useDb()
    const callback = vi.fn()

    onDbClientCreated(callback)
    useDb()

    expect(callback).toHaveBeenCalledTimes(1)
    expect(callback).toHaveBeenCalledWith(client)
  })
})
