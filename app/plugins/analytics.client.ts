import { isDemoMode } from '@shared/api/demo'
import { useUserStore } from '@entities/user'
import { getSafeStorage } from '@shared/lib/safe-storage'
import {
  ERROR_TRACKING,
  SOURCE_APP,
  createAmplitudeTransport,
  createConsoleTransport,
  createErrorLimiter,
  createErrorReporter,
  currentAttribution,
  describeError,
  flushAnalytics,
  flushRequestSummary,
  identifyUser,
  installClickTracking,
  installSectionTracking,
  isAutomatedVisitor,
  isInternalAccount,
  isInternalBrowser,
  isLocalHost,
  pageOf,
  parseStoredAttribution,
  rememberInternalBrowser,
  resetUser,
  resolveAnalyticsMode,
  startAnalytics,
  startVisit,
  stopAnalytics,
  toInitialUserProps,
  track,
  type AnalyticsEvent,
  type AnalyticsTransport,
} from '@shared/lib/analytics'

const IDLE_TIMEOUT_MS = 3000
const LATE_SECTION_SCAN_MS = 1500
const MOBILE_QUERY = '(max-width: 767px)'
const SIGN_IN_REFERRERS = ['accounts.google.com']

const whenIdle = () =>
  new Promise<void>((resolve) => {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(() => resolve(), { timeout: IDLE_TIMEOUT_MS })
      return
    }
    setTimeout(resolve, IDLE_TIMEOUT_MS / 2)
  })

const browserStorage = () => {
  try {
    return getSafeStorage()
  } catch {
    return undefined
  }
}

const hostOf = (url: string): string[] => {
  try {
    return [new URL(url).hostname]
  } catch {
    return []
  }
}

export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig().public
  const isDemo = isDemoMode()
  const isAutomated = isAutomatedVisitor(navigator)
  const isLocal = isLocalHost(window.location.hostname) && !config.amplitudeServerUrl
  const storage = browserStorage()
  const isInternal = isInternalBrowser(storage)
  const mode = resolveAnalyticsMode({
    apiKey: config.amplitudeApiKey,
    isDev: import.meta.dev,
    isDemo,
    isAutomated,
    isLocal,
    isInternal,
  })
  const reportsErrors =
    Boolean(config.sentryDsn) && !import.meta.dev && !isDemo && !isAutomated && !isLocal && !isInternal

  if (mode === 'off' && !reportsErrors) {
    startAnalytics({ transport: null, context: () => ({}) })
    return
  }

  const router = useRouter()
  const userStore = useUserStore()

  startVisit({
    search: window.location.search,
    referrer: document.referrer,
    hostname: window.location.hostname,
    pathname: window.location.pathname,
    ignoredReferrers: [...SIGN_IN_REFERRERS, ...hostOf(config.supabaseUrl)],
  })

  const transports: Record<typeof mode, () => AnalyticsTransport | null> = {
    off: () => null,
    console: () => createConsoleTransport(),
    amplitude: () =>
      createAmplitudeTransport(
        {
          apiKey: config.amplitudeApiKey,
          serverZone: String(config.amplitudeServerZone).toUpperCase() === 'EU' ? 'EU' : 'US',
          serverUrl: config.amplitudeServerUrl || undefined,
        },
        () => whenIdle().then(() => import('@amplitude/analytics-browser/lite')),
      ),
  }

  startAnalytics({
    transport: transports[mode](),
    context: () => ({
      source_app: SOURCE_APP,
      ...pageOf(router.currentRoute.value.path),
      device_type: window.matchMedia(MOBILE_QUERY).matches ? 'mobile' : 'desktop',
      is_authenticated: Boolean(userStore.user),
      ...currentAttribution(),
    }),
  })

  const reporter = createErrorReporter({
    dsn: reportsErrors ? config.sentryDsn : '',
    environment: 'production',
    release: config.appRelease || undefined,
  })

  const send = (event: AnalyticsEvent, props: Record<string, unknown>) => track(event, props as never)

  let lastPagePath: string | null = null
  const trackPage = (path: string) => {
    const { page_path: pagePath } = pageOf(path)
    if (pagePath === lastPagePath) return

    lastPagePath = pagePath
    track('page_view')
  }

  router.beforeEach(() => {
    flushRequestSummary()
  })
  router.afterEach((to, _from, failure) => {
    if (!failure) trackPage(to.path)
  })

  const sections = installSectionTracking(document, send)
  installClickTracking(document, send, window.location.origin)

  nuxtApp.hook('page:finish', () => {
    sections.reset()
    nextTick(sections.scan)
    setTimeout(sections.scan, LATE_SECTION_SCAN_MS)
  })

  nuxtApp.hook('app:mounted', () => {
    trackPage(router.currentRoute.value.path)
    sections.scan()
    whenIdle().then(reporter.start)
  })

  watch(
    () => userStore.user?.id,
    (userId, previousUserId) => {
      if (!import.meta.dev && isInternalAccount(userId)) {
        rememberInternalBrowser(storage)
        stopAnalytics()
        reporter.stop()
        return
      }
      if (userId) {
        const stored = parseStoredAttribution(userStore.user?.user_metadata?.attribution)
        identifyUser(userId, toInitialUserProps(stored ?? currentAttribution() ?? {}))
        reporter.setUser(userId)
        return
      }
      if (previousUserId) {
        resetUser()
        reporter.setUser(null)
      }
    },
    { immediate: true },
  )

  const allowAppError = createErrorLimiter()
  const reportAppError = (error: unknown) => {
    const described = describeError(error)
    if (ERROR_TRACKING.ignoredMessages.some((message) => described.error_message.includes(message))) return
    if (allowAppError(`${described.error_name}: ${described.error_message}`)) track('app_error', described)
  }

  nuxtApp.hook('vue:error', (error) => {
    reportAppError(error)
    reporter.capture(error)
  })

  const onUncaught = (error: unknown) => {
    reportAppError(error)
    if (!reporter.isReady()) reporter.capture(error)
  }
  window.addEventListener('error', (event) => onUncaught(event.error ?? event.message))
  window.addEventListener('unhandledrejection', (event) => onUncaught(event.reason))

  const flush = () => {
    flushRequestSummary()
    flushAnalytics()
  }
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
})
