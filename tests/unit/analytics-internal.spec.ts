import { describe, expect, it } from 'vitest'
import { INTERNAL_BROWSER_KEY } from '@shared/lib/analytics/config'
import { isInternalAccount, isInternalBrowser, rememberInternalBrowser } from '@shared/lib/analytics/internal'

const fakeStorage = (initial: Record<string, string> = {}) => {
  const items = new Map(Object.entries(initial))
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  }
}

const blockedStorage = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

describe('isInternalAccount', () => {
  const team = ['11111111-1111-4111-8111-111111111111']

  it('recognises an account from the team list', () => {
    expect(isInternalAccount('11111111-1111-4111-8111-111111111111', team)).toBe(true)
    expect(isInternalAccount('11111111-1111-4111-8111-111111111111'.toUpperCase(), team)).toBe(true)
  })

  it('treats every other account and a signed-out visitor as a real user', () => {
    expect(isInternalAccount('22222222-2222-4222-8222-222222222222', team)).toBe(false)
    expect(isInternalAccount(undefined, team)).toBe(false)
    expect(isInternalAccount(null, team)).toBe(false)
    expect(isInternalAccount('', team)).toBe(false)
  })
})

describe('isInternalBrowser', () => {
  it('is false for a browser no team account has used', () => {
    expect(isInternalBrowser(fakeStorage())).toBe(false)
    expect(isInternalBrowser(undefined)).toBe(false)
  })

  it('is true once a team account was seen in this browser, also after sign-out', () => {
    const storage = fakeStorage()

    rememberInternalBrowser(storage)

    expect(storage.items.get(INTERNAL_BROWSER_KEY)).toBe('1')
    expect(isInternalBrowser(storage)).toBe(true)
  })

  it('does not break the page when the browser blocks storage', () => {
    expect(() => rememberInternalBrowser(blockedStorage)).not.toThrow()
    expect(() => rememberInternalBrowser(undefined)).not.toThrow()
    expect(isInternalBrowser(blockedStorage)).toBe(false)
  })
})
