import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { __resetDemoModeForTests, currentTime } from '@shared/api/demo'

describe('currentTime', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 11, 27, 21, 0) }))
  afterEach(() => {
    vi.useRealTimers()
    window.history.pushState({}, '', '/')
    __resetDemoModeForTests()
  })

  it('is the real time in the app', () => {
    window.history.pushState({}, '', '/app')
    __resetDemoModeForTests()

    expect(currentTime()).toEqual(new Date(2026, 11, 27, 21, 0))
  })

  it('is a morning of today in the demo, and it moves on', () => {
    window.history.pushState({}, '', '/demo')
    __resetDemoModeForTests()

    expect(currentTime()).toEqual(new Date(2026, 11, 27, 10, 35))
    vi.advanceTimersByTime(5 * 60_000)
    expect(currentTime()).toEqual(new Date(2026, 11, 27, 10, 40))
  })
})
