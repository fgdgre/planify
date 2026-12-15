import {
  AUTOMATED_VISITOR_PATTERN,
  EVENT_BUDGET,
  LOCAL_HOST_PATTERN,
  type AnalyticsEvent,
  type CleanProps,
  type ContextProps,
  type EventProps,
  type UserProps,
} from './config'
import { createRequestTracker, type RequestOutcome } from './request-tracking'
import { pickEventProps, pickUserProps } from './sanitize'

export interface AnalyticsTransport {
  track(event: string, props: CleanProps): void
  identify(userId: string, userProps: Record<string, string>): void
  reset(): void
  flush(): void
  stop(): void
}

export type AnalyticsMode = 'amplitude' | 'console' | 'off'

interface ModeInput {
  apiKey: string | undefined
  isDev: boolean
  isDemo: boolean
  isAutomated: boolean
  isLocal: boolean
  isInternal: boolean
}

export function resolveAnalyticsMode({ apiKey, isDev, isDemo, isAutomated, isLocal, isInternal }: ModeInput): AnalyticsMode {
  if (isDemo) return 'off'
  if (isDev) return 'console'
  if (isAutomated || isLocal || isInternal || !apiKey) return 'off'
  return 'amplitude'
}

export function isLocalHost(hostname: string): boolean {
  return LOCAL_HOST_PATTERN.test(hostname)
}

export function isAutomatedVisitor(browser: { webdriver?: boolean; userAgent: string }): boolean {
  return browser.webdriver === true || AUTOMATED_VISITOR_PATTERN.test(browser.userAgent)
}

export function createConsoleTransport(): AnalyticsTransport {
  return {
    track: (event, props) => console.debug('[analytics]', event, props),
    identify: (userId, userProps) => console.debug('[analytics] identify', userId, userProps),
    reset: () => console.debug('[analytics] reset'),
    flush: () => {},
    stop: () => console.debug('[analytics] stopped'),
  }
}

let started = false
let stopped = false
let transport: AnalyticsTransport | null = null
let getContext: () => ContextProps = () => ({})
let pending: Array<() => void> = []
let sentCount = 0
let lastCta: string | undefined
let requests = createRequestTracker((event, props) => send(event, props))

function send(event: AnalyticsEvent, props: Record<string, unknown>): void {
  try {
    if (!started) {
      if (pending.length < EVENT_BUDGET.maxQueuedBeforeReady) pending.push(() => send(event, props))
      return
    }
    if (!transport || sentCount >= EVENT_BUDGET.maxEventsPerPageLoad) return

    let context: ContextProps = {}
    try {
      context = getContext()
    } catch {
      context = {}
    }

    const clean = pickEventProps(event, { ...context, last_cta: lastCta, ...props })
    sentCount++
    if (event === 'cta_click' && typeof clean.name === 'string') lastCta = clean.name

    transport.track(event, clean)
  } catch {
    return
  }
}

export function startAnalytics(options: { transport: AnalyticsTransport | null; context: () => ContextProps }): void {
  transport = stopped ? null : options.transport
  getContext = options.context
  started = true

  const queued = pending
  pending = []
  if (transport) queued.forEach((call) => call())
}

export function stopAnalytics(): void {
  const current = transport

  stopped = true
  transport = null
  pending = []
  try {
    current?.stop()
  } catch {
    return
  }
}

export function track<E extends AnalyticsEvent>(event: E, props: EventProps<E> = {}): void {
  send(event, props)
}

export function identifyUser(userId: string, userProps: UserProps = {}): void {
  try {
    if (!started) {
      if (pending.length < EVENT_BUDGET.maxQueuedBeforeReady) pending.push(() => identifyUser(userId, userProps))
      return
    }
    transport?.identify(userId, pickUserProps(userProps))
  } catch {
    return
  }
}

export function resetUser(): void {
  lastCta = undefined
  try {
    transport?.reset()
  } catch {
    return
  }
}

export function flushAnalytics(): void {
  try {
    transport?.flush()
  } catch {
    return
  }
}

export function recordRequest(outcome: RequestOutcome): void {
  requests.record(outcome)
}

export function flushRequestSummary(): void {
  requests.flushSummary()
}

export function __resetAnalyticsForTests(): void {
  started = false
  stopped = false
  transport = null
  getContext = () => ({})
  pending = []
  sentCount = 0
  lastCta = undefined
  requests = createRequestTracker((event, props) => send(event, props))
}
