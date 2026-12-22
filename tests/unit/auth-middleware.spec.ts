import { beforeEach, describe, expect, it, vi } from 'vitest'

const store = { user: null as { id: string } | null, initPromise: null, setInitPromise: vi.fn() }
const navigateTo = vi.fn((target: unknown) => target)

vi.mock('@features/auth', () => ({ useInitApp: () => ({ initializeApp: vi.fn() }) }))
vi.mock('@entities/user', () => ({ useUserStore: () => store }))
vi.stubGlobal('defineNuxtRouteMiddleware', (handler: unknown) => handler)
vi.stubGlobal('navigateTo', navigateTo)
vi.stubGlobal('useRouter', () => ({
  resolve: ({ path, query }: { path: string; query: Record<string, string> }) => ({ fullPath: `${path}?${new URLSearchParams(query)}` }),
}))

const { rememberReturnPath } = await import('@shared/lib/return-path')
const middleware = (await import('../../app/middleware/auth.global')).default as unknown as (to: unknown) => Promise<unknown>

const CONSENT = '/oauth/consent?authorization_id=abc'
const visit = (path: string, query: Record<string, string> = {}) => middleware({ path, query, hash: '' })

beforeEach(() => {
  sessionStorage.clear()
  navigateTo.mockClear()
  store.user = null
})

describe('sign-in for a consent request', () => {
  it('asks to sign in and keeps the request', async () => {
    await visit('/oauth/consent', { authorization_id: 'abc' })
    expect(navigateTo).toHaveBeenCalledWith({ path: '/login', query: { redirectTo: CONSENT } })
  })

  it('returns to the request after a Google sign-in, once', async () => {
    store.user = { id: 'user-1' }
    rememberReturnPath(CONSENT)

    await visit('/app')
    expect(navigateTo).toHaveBeenCalledWith(CONSENT, { replace: true })

    navigateTo.mockClear()
    await visit('/app')
    expect(navigateTo).not.toHaveBeenCalled()
  })

  it('leaves other pages alone', async () => {
    store.user = { id: 'user-1' }
    rememberReturnPath(CONSENT)

    await visit('/app/settings')
    expect(navigateTo).not.toHaveBeenCalled()
  })
})
