import { afterEach, describe, expect, it, vi } from 'vitest'
import { clockOptions, deviceClock, setClock, timeOf, timesOf } from '@shared/lib/clock'
import { userPreferencesSchema } from '@features/settings/schemas/preferences'

const at = (hour: number, minute = 0) => new Date(2026, 11, 22, hour, minute)

describe('the clock of the whole app', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    setClock(undefined)
  })

  it('shows 24 hours or AM and PM, as chosen', () => {
    setClock('24h')
    expect(timesOf(at(0, 5), at(13))).toBe('00:05–13:00')

    setClock('12h')
    expect(timeOf(at(0, 5))).toBe('12:05 AM')
    expect(timesOf(at(9), at(13))).toBe('9:00 AM–1:00 PM')
  })

  it('follows the device to another time zone while the app is open', () => {
    const noon = new Date('2026-12-22T12:00:00Z')
    setClock('24h')

    vi.stubEnv('TZ', 'Europe/Warsaw')
    expect(timeOf(noon)).toBe('13:00')
    vi.stubEnv('TZ', 'America/New_York')
    expect(timeOf(noon)).toBe('07:00')
  })

  it('fits into a longer date', () => {
    const long = () => at(13).toLocaleString('en-US', { month: 'short', day: 'numeric', ...clockOptions() })

    setClock('24h')
    expect(long()).toBe('Dec 22, 13:00')
    setClock('12h')
    expect(long()).toBe('Dec 22, 1:00 PM')
  })

  it('starts with what the device uses', () => {
    expect(deviceClock('en-US')).toBe('12h')
    expect(deviceClock('uk-UA')).toBe('24h')
  })

  it('is stored with the preferences, and a broken value is ignored', () => {
    expect(userPreferencesSchema.parse({ eventsColors: {}, clock: '12h' }).clock).toBe('12h')
    expect(userPreferencesSchema.parse({ eventsColors: {}, clock: 'sundial' }).clock).toBeUndefined()
  })
})
