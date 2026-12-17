import { afterEach, describe, expect, it, vi } from 'vitest'
import { canonicalTimeZone, deviceTimeZone, isValidTimeZone, listTimeZones, timeZoneLabel, timeZoneOffset } from '@shared/lib/time-zone'

const WINTER = new Date('2026-01-15T12:00:00Z')
const SUMMER = new Date('2026-07-15T12:00:00Z')

afterEach(() => vi.restoreAllMocks())

describe('isValidTimeZone', () => {
  it('accepts names the runtime knows', () => {
    expect(isValidTimeZone('Europe/Kyiv')).toBe(true)
    expect(isValidTimeZone('America/New_York')).toBe(true)
    expect(isValidTimeZone('UTC')).toBe(true)
  })

  it('rejects unknown names and values that are not text', () => {
    expect(isValidTimeZone('Mars/Olympus')).toBe(false)
    expect(isValidTimeZone('')).toBe(false)
    expect(isValidTimeZone('   ')).toBe(false)
    expect(isValidTimeZone(42)).toBe(false)
    expect(isValidTimeZone(null)).toBe(false)
    expect(isValidTimeZone(undefined)).toBe(false)
  })
})

describe('canonicalTimeZone', () => {
  it('replaces the old spelling of the Kyiv zone', () => {
    expect(canonicalTimeZone('Europe/Kiev')).toBe('Europe/Kyiv')
  })

  it('leaves other zones as they are', () => {
    expect(canonicalTimeZone('Europe/Warsaw')).toBe('Europe/Warsaw')
  })
})

describe('deviceTimeZone', () => {
  it('returns the zone the device reports, in its current spelling', () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: 'Europe/Kiev' } as Intl.ResolvedDateTimeFormatOptions)

    expect(deviceTimeZone()).toBe('Europe/Kyiv')
  })

  it('falls back to UTC when the device reports nothing usable', () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: undefined } as unknown as Intl.ResolvedDateTimeFormatOptions)

    expect(deviceTimeZone()).toBe('UTC')
  })
})

describe('listTimeZones', () => {
  it('lists each zone once, in alphabetical order, with UTC and the current Kyiv spelling', () => {
    const zones = listTimeZones()

    expect(zones).toContain('UTC')
    expect(zones).toContain('Europe/Kyiv')
    expect(zones).not.toContain('Europe/Kiev')
    expect(new Set(zones).size).toBe(zones.length)
    expect(zones).toEqual([...zones].sort((a, b) => a.localeCompare(b)))
  })

  it('adds valid extra zones and ignores invalid ones', () => {
    const zones = listTimeZones(['Etc/GMT+5', 'Mars/Olympus'])

    expect(zones).toContain('Etc/GMT+5')
    expect(zones).not.toContain('Mars/Olympus')
  })

  it('still offers UTC and the extras when the runtime cannot list zones', () => {
    vi.spyOn(Intl, 'supportedValuesOf').mockImplementation(() => {
      throw new RangeError('unsupported')
    })

    expect(listTimeZones(['Europe/Warsaw'])).toEqual(['Europe/Warsaw', 'UTC'])
  })
})

describe('timeZoneOffset', () => {
  it('gives the offset from UTC at the given moment', () => {
    expect(timeZoneOffset('Europe/Kyiv', WINTER)).toBe('UTC+2')
    expect(timeZoneOffset('Europe/Kyiv', SUMMER)).toBe('UTC+3')
    expect(timeZoneOffset('America/New_York', WINTER)).toBe('UTC-5')
    expect(timeZoneOffset('Asia/Kolkata', WINTER)).toBe('UTC+5:30')
    expect(timeZoneOffset('UTC', WINTER)).toBe('UTC')
  })

  it('writes a zero offset as plain UTC, however the runtime spells it', () => {
    const reportOffsetAs = (value: string) =>
      vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts').mockReturnValue([{ type: 'timeZoneName', value }])

    reportOffsetAs('GMT+0')
    expect(timeZoneOffset('UTC', WINTER)).toBe('UTC')

    reportOffsetAs('GMT+00:00')
    expect(timeZoneOffset('Africa/Abidjan', WINTER)).toBe('UTC')
  })

  it('writes negative offsets with a plain hyphen', () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts').mockReturnValue([{ type: 'timeZoneName', value: 'GMT\u22125' }])

    expect(timeZoneOffset('America/New_York', WINTER)).toBe('UTC-5')
  })
})

describe('timeZoneLabel', () => {
  it('shows the readable name with the offset', () => {
    expect(timeZoneLabel('America/New_York', WINTER)).toBe('America/New York (UTC-5)')
    expect(timeZoneLabel('Europe/Kyiv', SUMMER)).toBe('Europe/Kyiv (UTC+3)')
  })
})
