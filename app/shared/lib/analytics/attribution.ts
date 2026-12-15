import { AD_CLICK_ID_PLATFORMS, ATTRIBUTION_QUERY_KEYS, SEARCH_ENGINE_DOMAINS } from './config'
import { normalizePath, scrubText } from './sanitize'

const ATTRIBUTION_KEYS = [
  'source',
  ...ATTRIBUTION_QUERY_KEYS,
  'ad_platform',
  'referrer_domain',
  'landing_page',
] as const

type AttributionKey = (typeof ATTRIBUTION_KEYS)[number]

export type Attribution = { source: string; landing_page: string } & { [K in AttributionKey]?: string }

export interface VisitEntry {
  search: string
  referrer: string
  hostname: string
  pathname: string
  ignoredReferrers?: readonly string[]
}

function externalReferrerDomain(referrer: string, hostname: string, ignored: readonly string[]): string | undefined {
  try {
    const url = new URL(referrer)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined
    return url.hostname === hostname || ignored.includes(url.hostname) ? undefined : url.hostname
  } catch {
    return undefined
  }
}

function isSearchEngine(domain: string): boolean {
  return SEARCH_ENGINE_DOMAINS.some((engine) => domain.startsWith(engine) || domain.includes(`.${engine}`))
}

export function readAttribution({ search, referrer, hostname, pathname, ignoredReferrers = [] }: VisitEntry): Attribution {
  const params = new URLSearchParams(search)
  const attribution: Attribution = { source: 'direct', landing_page: normalizePath(pathname) }

  for (const key of ATTRIBUTION_QUERY_KEYS) {
    const value = params.get(key)
    if (value) attribution[key] = scrubText(value)
  }

  for (const [clickId, platform] of Object.entries(AD_CLICK_ID_PLATFORMS)) {
    if (params.get(clickId)) {
      attribution.ad_platform = platform
      break
    }
  }

  const referrerDomain = externalReferrerDomain(referrer, hostname, ignoredReferrers)
  if (referrerDomain) attribution.referrer_domain = referrerDomain

  const hasCampaign = ATTRIBUTION_QUERY_KEYS.some((key) => attribution[key]) || Boolean(attribution.ad_platform)

  if (hasCampaign) attribution.source = 'campaign'
  else if (referrerDomain) attribution.source = isSearchEngine(referrerDomain) ? 'organic_search' : 'referral'

  return attribution
}

export function toInitialUserProps(attribution: Partial<Attribution>): Record<string, string> {
  const props: Record<string, string> = {}

  for (const key of ATTRIBUTION_KEYS) {
    const value = attribution[key]
    if (value) props[`initial_${key}`] = value
  }

  return props
}

export function parseStoredAttribution(stored: unknown): Attribution | null {
  if (!stored || typeof stored !== 'object') return null

  const values = stored as Record<string, unknown>
  const attribution: Partial<Attribution> = {}

  for (const key of ATTRIBUTION_KEYS) {
    const value = values[key]
    if (typeof value === 'string' && value !== '') attribution[key] = scrubText(value)
  }

  if (!attribution.source || !attribution.landing_page) return null

  return attribution as Attribution
}

let visitAttribution: Attribution | null = null

export function startVisit(entry: VisitEntry): Attribution {
  visitAttribution ??= readAttribution(entry)
  return visitAttribution
}

export function currentAttribution(): Attribution | null {
  return visitAttribution
}

export function __resetVisitForTests(): void {
  visitAttribution = null
}
