const FALLBACK_TIME_ZONE = 'UTC'

const ZERO_OFFSET = /^([+-]0{1,2}(:00)?)?$/

const RENAMED_TIME_ZONES: Record<string, string> = {
  'Europe/Kiev': 'Europe/Kyiv',
}

export const isValidTimeZone = (value: unknown): value is string => {
  if (typeof value !== 'string' || !value.trim()) return false

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

export const canonicalTimeZone = (timeZone: string): string => {
  const renamed = RENAMED_TIME_ZONES[timeZone]
  return renamed && isValidTimeZone(renamed) ? renamed : timeZone
}

export const deviceTimeZone = (): string => {
  const reported = new Intl.DateTimeFormat().resolvedOptions().timeZone
  return isValidTimeZone(reported) ? canonicalTimeZone(reported) : FALLBACK_TIME_ZONE
}

const supportedTimeZones = (): string[] => {
  try {
    return Intl.supportedValuesOf('timeZone')
  } catch {
    return []
  }
}

export const listTimeZones = (extra: string[] = []): string[] => {
  const zones = [...supportedTimeZones(), FALLBACK_TIME_ZONE, ...extra.filter(isValidTimeZone)].map(canonicalTimeZone)
  return [...new Set(zones)].sort((a, b) => a.localeCompare(b))
}

export const timeZoneOffset = (timeZone: string, at: Date = new Date()): string => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' }).formatToParts(at)
  const name = parts.find((part) => part.type === 'timeZoneName')?.value ?? 'GMT'
  const offset = name.replace('GMT', '').replace('\u2212', '-')
  return ZERO_OFFSET.test(offset) ? FALLBACK_TIME_ZONE : `${FALLBACK_TIME_ZONE}${offset}`
}

export const timeZoneLabel = (timeZone: string, at: Date = new Date()): string =>
  `${timeZone.replaceAll('_', ' ')} (${timeZoneOffset(timeZone, at)})`
