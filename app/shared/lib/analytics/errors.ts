import { ERROR_TRACKING } from './config'
import { scrubText } from './sanitize'

type SentrySdk = Pick<typeof import('@sentry/browser'), 'init' | 'captureException' | 'setUser' | 'getDefaultIntegrations'>

interface SentryEventLike {
  message?: string
  exception?: { values?: Array<{ type?: string; value?: string }> }
  request?: { url?: string }
}

interface BreadcrumbLike {
  data?: Record<string, unknown>
}

export interface ErrorReporterOptions {
  dsn: string | undefined
  environment: string
  release?: string
}

const MAX_HELD_ERRORS = 20
const SESSION_INTEGRATION = 'BrowserSession'
const URL_BREADCRUMB_KEYS = ['url', 'from', 'to']

export function describeError(error: unknown): { error_name: string; error_message: string } {
  if (error instanceof Error) {
    return { error_name: error.name || 'Error', error_message: scrubText(error.message || 'Unknown error') }
  }
  if (typeof error === 'string' && error !== '') return { error_name: 'Error', error_message: scrubText(error) }
  return { error_name: 'Error', error_message: 'Unknown error' }
}

export function scrubUrl(url: string): string {
  const [withoutQuery = ''] = url.split(/[?#]/)
  return /^(https?:\/\/|\/)/.test(url) ? withoutQuery : url
}

export function createErrorLimiter(): (key: string) => boolean {
  const seen = new Set<string>()

  return (key) => {
    if (seen.has(key) || seen.size >= ERROR_TRACKING.maxReportsPerPageLoad) return false
    seen.add(key)
    return true
  }
}

export function createErrorReporter(
  { dsn, environment, release }: ErrorReporterOptions,
  load: () => Promise<SentrySdk> = () => import('./sentry-sdk'),
) {
  let sentry: SentrySdk | null = null
  let dead = !dsn
  let held: unknown[] = []
  let userId: string | null = null
  const allow = createErrorLimiter()

  const beforeSend = <T extends SentryEventLike>(event: T): T | null => {
    if (dead) return null

    const first = event.exception?.values?.[0]
    const key = first ? `${first.type}: ${first.value}` : (event.message ?? 'unknown')
    if (!allow(key)) return null

    if (event.request?.url) event.request.url = scrubUrl(event.request.url)
    if (event.message) event.message = scrubText(event.message)
    for (const value of event.exception?.values ?? []) {
      if (value.value) value.value = scrubText(value.value)
    }
    return event
  }

  const beforeBreadcrumb = <T extends BreadcrumbLike>(breadcrumb: T): T => {
    for (const key of URL_BREADCRUMB_KEYS) {
      const value = breadcrumb.data?.[key]
      if (typeof value === 'string') breadcrumb.data![key] = scrubUrl(value)
    }
    return breadcrumb
  }

  const start = () => {
    if (dead || sentry) return

    load()
      .then((loaded) => {
        if (dead) return

        loaded.init({
          dsn,
          environment,
          ...(release && { release }),
          dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
          defaultIntegrations: false,
          integrations: loaded.getDefaultIntegrations({}).filter((integration) => integration.name !== SESSION_INTEGRATION),
          ignoreErrors: [...ERROR_TRACKING.ignoredMessages],
          denyUrls: [...ERROR_TRACKING.ignoredScriptUrls],
          beforeSend: beforeSend as never,
          beforeBreadcrumb: beforeBreadcrumb as never,
        })
        sentry = loaded

        if (userId) loaded.setUser({ id: userId })
        const queued = held
        held = []
        queued.forEach((error) => loaded.captureException(error))
      })
      .catch(() => {
        dead = true
        held = []
      })
  }

  const capture = (error: unknown) => {
    if (dead) return

    if (sentry) {
      sentry.captureException(error)
      return
    }
    if (held.length < MAX_HELD_ERRORS) held.push(error)
  }

  const setUser = (id: string | null) => {
    userId = id
    sentry?.setUser(id ? { id } : null)
  }

  const stop = () => {
    dead = true
    held = []
  }

  return { start, capture, setUser, stop, isReady: () => sentry !== null }
}
