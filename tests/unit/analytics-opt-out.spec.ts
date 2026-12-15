import { describe, expect, it } from 'vitest'
import { ANALYTICS_OPT_OUT_KEY } from '@shared/lib/analytics/config'
import { resolveOptOut } from '@shared/lib/analytics/opt-out'

const fakeStorage = (initial: Record<string, string> = {}) => {
  const items = new Map(Object.entries(initial))
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  }
}

describe('resolveOptOut', () => {
  it('is off for a browser that never asked', () => {
    const storage = fakeStorage()

    expect(resolveOptOut({ search: '', storage })).toBe(false)
    expect(storage.items.size).toBe(0)
  })

  it('remembers the choice when the page is opened with ?analytics=off', () => {
    const storage = fakeStorage()

    expect(resolveOptOut({ search: '?utm_source=x&analytics=off', storage })).toBe(true)
    expect(storage.items.get(ANALYTICS_OPT_OUT_KEY)).toBe('1')
    expect(resolveOptOut({ search: '', storage })).toBe(true)
  })

  it('forgets the choice when the page is opened with ?analytics=on', () => {
    const storage = fakeStorage({ [ANALYTICS_OPT_OUT_KEY]: '1' })

    expect(resolveOptOut({ search: '?analytics=on', storage })).toBe(false)
    expect(storage.items.size).toBe(0)
  })

  it('ignores any other value', () => {
    const storage = fakeStorage()

    expect(resolveOptOut({ search: '?analytics=maybe', storage })).toBe(false)
    expect(storage.items.size).toBe(0)
  })

  it('still honours the link for this page load when the browser blocks storage', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }

    expect(resolveOptOut({ search: '?analytics=off', storage: blocked })).toBe(true)
    expect(resolveOptOut({ search: '', storage: blocked })).toBe(false)
  })
})
