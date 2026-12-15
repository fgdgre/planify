import { REQUEST_TRACKING, type AnalyticsEvent } from './config'

export interface RequestOutcome {
  endpoint: string
  method: string
  status: number
  errorCode?: string
  errorMessage?: string
}

type Track = (event: AnalyticsEvent, props: Record<string, unknown>) => void
type Fetch = (req: RequestInfo | URL, init?: RequestInit) => Promise<Response>

export function describeRequest(req: RequestInfo | URL, init?: RequestInit): { endpoint: string; method: string } {
  const method = (init?.method ?? (req instanceof Request ? req.method : 'GET')).toUpperCase()
  const raw = req instanceof Request ? req.url : String(req)

  try {
    const url = new URL(raw, 'http://localhost')
    const path = url.pathname.replace(/^\/+|\/+$/g, '')
    const queryKey = REQUEST_TRACKING.endpointQueryKeys[path]
    const variant = queryKey ? url.searchParams.get(queryKey) : null

    return { endpoint: variant ? `${path}:${variant}` : path, method }
  } catch {
    return { endpoint: 'unknown', method }
  }
}

export function createRequestTracker(track: Track) {
  let readSuccessCount = 0
  let suppressedErrorCount = 0
  let errorCounts = new Map<string, number>()

  const isFailure = (status: number) => status === 0 || status >= 400

  const isCountedOnly = ({ endpoint, method }: RequestOutcome) =>
    (REQUEST_TRACKING.readMethods as readonly string[]).includes(method) ||
    (REQUEST_TRACKING.countedOnlyEndpoints as readonly string[]).includes(endpoint)

  const record = (outcome: RequestOutcome) => {
    if (isFailure(outcome.status)) {
      const key = [outcome.endpoint, outcome.method, outcome.status, outcome.errorCode].join('|')
      const seen = (errorCounts.get(key) ?? 0) + 1
      errorCounts.set(key, seen)

      if (seen > REQUEST_TRACKING.maxSameErrorPerPage) {
        suppressedErrorCount++
        return
      }

      track('request_error', {
        endpoint: outcome.endpoint,
        method: outcome.method,
        status_code: outcome.status,
        error_code: outcome.errorCode,
        error_message: outcome.errorMessage,
      })
      return
    }

    if (isCountedOnly(outcome)) {
      readSuccessCount++
      return
    }

    track('request_success', { endpoint: outcome.endpoint, method: outcome.method, status_code: outcome.status })
  }

  const flushSummary = () => {
    if (readSuccessCount === 0 && suppressedErrorCount === 0) return

    track('requests_summary', { read_success_count: readSuccessCount, suppressed_error_count: suppressedErrorCount })
    readSuccessCount = 0
    suppressedErrorCount = 0
    errorCounts = new Map()
  }

  return { record, flushSummary }
}

const asText = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined)

async function readErrorBody(response: Response): Promise<Pick<RequestOutcome, 'errorCode' | 'errorMessage'>> {
  try {
    const body = (await response.clone().json()) as Record<string, unknown> | null
    if (!body || typeof body !== 'object') return {}

    const errorCode = asText(body.error_code) ?? asText(body.code) ?? asText(body.error)
    const errorMessage = asText(body.message) ?? asText(body.msg) ?? asText(body.error_description)

    return { ...(errorCode && { errorCode }), ...(errorMessage && { errorMessage }) }
  } catch {
    return {}
  }
}

export function withRequestTracking(fetchImpl: Fetch, record: (outcome: RequestOutcome) => void): Fetch {
  const safeRecord = (outcome: RequestOutcome) => {
    try {
      record(outcome)
    } catch {
      return
    }
  }

  return async (req, init) => {
    const request = describeRequest(req, init)

    let response: Response
    try {
      response = await fetchImpl(req, init)
    } catch (error) {
      const aborted = init?.signal?.aborted || (error instanceof Error && error.name === 'AbortError')
      if (!aborted) {
        safeRecord({
          ...request,
          status: 0,
          errorCode: 'network_error',
          errorMessage: error instanceof Error ? error.message : String(error),
        })
      }
      throw error
    }

    if (response.ok) safeRecord({ ...request, status: response.status })
    else safeRecord({ ...request, status: response.status, ...(await readErrorBody(response)) })

    return response
  }
}
