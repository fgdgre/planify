import {
  ANALYTICS_EVENTS,
  ANALYTICS_PAGES,
  ANALYTICS_PROPERTIES,
  CONTEXT_PROPERTIES,
  MAX_PROPERTY_LENGTH,
  USER_PROPERTIES,
  type AnalyticsEvent,
  type AnalyticsProperty,
  type CleanProps,
} from './config'

const EMAIL_RE = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi

export function scrubText(value: string): string {
  return value.replace(EMAIL_RE, '[email]').replace(UUID_RE, '[id]').slice(0, MAX_PROPERTY_LENGTH)
}

export function normalizePath(path: string): string {
  const [pathname = '/'] = path.split(/[?#]/)
  const trimmed = pathname.replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

export function pageOf(path: string): { feature: string; page: string; page_path: string } {
  const pagePath = normalizePath(path)
  const known = (ANALYTICS_PAGES as Record<string, { feature: string; page: string }>)[pagePath]

  return {
    feature: known?.feature ?? 'unknown',
    page: known?.page ?? 'unknown',
    page_path: scrubText(pagePath),
  }
}

function cleanValue(name: AnalyticsProperty, value: unknown): string | number | boolean | undefined {
  const expected = ANALYTICS_PROPERTIES[name]

  if (expected === 'string') return typeof value === 'string' && value !== '' ? scrubText(value) : undefined
  if (expected === 'number') return typeof value === 'number' && Number.isFinite(value) ? value : undefined
  return typeof value === 'boolean' ? value : undefined
}

export function pickEventProps(event: AnalyticsEvent, props: Record<string, unknown>): CleanProps {
  const allowed: readonly AnalyticsProperty[] = [...CONTEXT_PROPERTIES, ...ANALYTICS_EVENTS[event]]
  const clean: CleanProps = {}

  for (const name of allowed) {
    const value = cleanValue(name, props[name])
    if (value !== undefined) clean[name] = value
  }

  return clean
}

export function pickUserProps(props: Record<string, unknown>): Record<string, string> {
  const clean: Record<string, string> = {}

  for (const name of USER_PROPERTIES) {
    const value = props[name]
    if (typeof value === 'string' && value !== '') clean[name] = scrubText(value)
  }

  return clean
}
