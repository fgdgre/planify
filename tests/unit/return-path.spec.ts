import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { rememberReturnPath, takeReturnPath } from '@shared/lib/return-path'

const CONSENT = '/oauth/consent?authorization_id=abc'

beforeEach(() => {
  sessionStorage.clear()
  vi.useFakeTimers({ now: new Date('2026-12-22T12:00:00.000Z') })
})

afterEach(() => vi.useRealTimers())

describe('return path', () => {
  it('gives the page back once', () => {
    rememberReturnPath(CONSENT)

    expect(takeReturnPath()).toBe(CONSENT)
    expect(takeReturnPath()).toBeNull()
  })

  it('forgets a page from a sign-in that was given up long ago', () => {
    rememberReturnPath(CONSENT)
    vi.advanceTimersByTime(10 * 60_000 + 1)

    expect(takeReturnPath()).toBeNull()
  })

  it('a sign-in without a page clears the one before it', () => {
    rememberReturnPath(CONSENT)
    rememberReturnPath(undefined)

    expect(takeReturnPath()).toBeNull()
  })

  it.each(['https://evil.test', '//evil.test', 42, ['/a']])('never keeps %s', (value) => {
    rememberReturnPath(value)
    expect(takeReturnPath()).toBeNull()
  })

  it('ignores a stored value that was changed', () => {
    sessionStorage.setItem('planify:return-path', '{"path":"//evil.test","at":1766404800000}')
    expect(takeReturnPath()).toBeNull()

    sessionStorage.setItem('planify:return-path', 'broken')
    expect(takeReturnPath()).toBeNull()
  })
})
