import { describe, expect, it, vi } from 'vitest'
import { createRequestTracker, describeRequest, withRequestTracking } from '@shared/lib/analytics/request-tracking'
import { REQUEST_TRACKING } from '@shared/lib/analytics/config'

const BASE = 'https://project.supabase.co'

const setup = () => {
  const track = vi.fn()
  return { track, tracker: createRequestTracker(track) }
}

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

describe('describeRequest', () => {
  it('names a request by its path and drops the query', () => {
    expect(describeRequest(`${BASE}/rest/v1/notes?user_id=eq.42&select=*`, { method: 'PATCH' })).toEqual({
      endpoint: 'rest/v1/notes',
      method: 'PATCH',
    })
  })

  it('defaults to GET and reads the method of a Request object', () => {
    expect(describeRequest(`${BASE}/rest/v1/notes`).method).toBe('GET')
    expect(describeRequest(new Request(`${BASE}/rest/v1/notes`, { method: 'DELETE' })).method).toBe('DELETE')
  })

  it('tells sign-in from a session refresh', () => {
    expect(describeRequest(`${BASE}/auth/v1/token?grant_type=password`, { method: 'POST' }).endpoint).toBe('auth/v1/token:password')
    expect(describeRequest(`${BASE}/auth/v1/token?grant_type=refresh_token`, { method: 'POST' }).endpoint).toBe(
      'auth/v1/token:refresh_token',
    )
  })

  it('keeps the function name and drops its query', () => {
    expect(describeRequest(`${BASE}/functions/v1/google-oauth-start?app_origin=https%3A%2F%2Fx`, { method: 'GET' }).endpoint).toBe(
      'functions/v1/google-oauth-start',
    )
  })
})

describe('request tracker', () => {
  it('sends every successful write as its own event', () => {
    const { track, tracker } = setup()

    tracker.record({ endpoint: 'rest/v1/notes', method: 'POST', status: 201 })

    expect(track).toHaveBeenCalledWith('request_success', { endpoint: 'rest/v1/notes', method: 'POST', status_code: 201 })
  })

  it('counts successful reads and sends them as one summary', () => {
    const { track, tracker } = setup()

    tracker.record({ endpoint: 'rest/v1/notes', method: 'GET', status: 200 })
    tracker.record({ endpoint: 'rest/v1/calendar_events', method: 'GET', status: 200 })
    expect(track).not.toHaveBeenCalled()

    tracker.flushSummary()

    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith('requests_summary', { read_success_count: 2, suppressed_error_count: 0 })
  })

  it('only counts successful calls of the endpoints marked as background ones', () => {
    const { track, tracker } = setup()

    tracker.record({ endpoint: REQUEST_TRACKING.countedOnlyEndpoints[0], method: 'POST', status: 200 })
    expect(track).not.toHaveBeenCalled()

    tracker.flushSummary()
    expect(track).toHaveBeenCalledWith('requests_summary', { read_success_count: 1, suppressed_error_count: 0 })
  })

  it('sends a failed request with its status, code and message, reads included', () => {
    const { track, tracker } = setup()

    tracker.record({ endpoint: 'rest/v1/notes', method: 'GET', status: 500, errorCode: 'PGRST301', errorMessage: 'boom' })

    expect(track).toHaveBeenCalledWith('request_error', {
      endpoint: 'rest/v1/notes',
      method: 'GET',
      status_code: 500,
      error_code: 'PGRST301',
      error_message: 'boom',
    })
  })

  it('stops repeating the same failure and reports how many it held back', () => {
    const { track, tracker } = setup()
    const failure = { endpoint: 'rest/v1/notes', method: 'GET', status: 500, errorCode: 'x', errorMessage: 'boom' }

    for (let i = 0; i < REQUEST_TRACKING.maxSameErrorPerPage + 4; i++) tracker.record(failure)

    expect(track).toHaveBeenCalledTimes(REQUEST_TRACKING.maxSameErrorPerPage)

    tracker.flushSummary()
    expect(track).toHaveBeenLastCalledWith('requests_summary', { read_success_count: 0, suppressed_error_count: 4 })
  })

  it('sends no summary when there is nothing to report, and starts fresh after one', () => {
    const { track, tracker } = setup()

    tracker.flushSummary()
    expect(track).not.toHaveBeenCalled()

    tracker.record({ endpoint: 'rest/v1/notes', method: 'GET', status: 200 })
    tracker.flushSummary()
    tracker.flushSummary()
    expect(track).toHaveBeenCalledTimes(1)
  })
})

describe('withRequestTracking', () => {
  it('returns the response untouched and records a success', async () => {
    const response = jsonResponse(200, [{ id: 1 }])
    const record = vi.fn()
    const tracked = withRequestTracking(async () => response, record)

    const result = await tracked(`${BASE}/rest/v1/notes?select=*`)

    expect(result).toBe(response)
    expect(await result.json()).toEqual([{ id: 1 }])
    expect(record).toHaveBeenCalledWith({ endpoint: 'rest/v1/notes', method: 'GET', status: 200 })
  })

  it('reads the error code and message of a failed response and leaves its body readable', async () => {
    const record = vi.fn()
    const tracked = withRequestTracking(async () => jsonResponse(400, { code: '23505', message: 'duplicate key' }), record)

    const result = await tracked(`${BASE}/rest/v1/notes`, { method: 'POST' })

    expect(record).toHaveBeenCalledWith({
      endpoint: 'rest/v1/notes',
      method: 'POST',
      status: 400,
      errorCode: '23505',
      errorMessage: 'duplicate key',
    })
    expect(await result.json()).toEqual({ code: '23505', message: 'duplicate key' })
  })

  it('understands the error shape of the auth service and of edge functions', async () => {
    const record = vi.fn()
    const auth = withRequestTracking(async () => jsonResponse(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }), record)
    const edge = withRequestTracking(async () => jsonResponse(403, { error: 'origin_not_allowed' }), record)

    await auth(`${BASE}/auth/v1/token?grant_type=password`, { method: 'POST' })
    await edge(`${BASE}/functions/v1/google-sync-events`, { method: 'POST' })

    expect(record.mock.calls[0][0]).toMatchObject({ errorCode: 'invalid_credentials', errorMessage: 'Invalid login credentials' })
    expect(record.mock.calls[1][0]).toMatchObject({ errorCode: 'origin_not_allowed' })
  })

  it('records a failed response whose body is not JSON', async () => {
    const record = vi.fn()
    const tracked = withRequestTracking(async () => new Response('Bad gateway', { status: 502 }), record)

    await tracked(`${BASE}/rest/v1/notes`)

    expect(record).toHaveBeenCalledWith({ endpoint: 'rest/v1/notes', method: 'GET', status: 502 })
  })

  it('records a network failure and still throws it', async () => {
    const record = vi.fn()
    const failure = new TypeError('Failed to fetch')
    const tracked = withRequestTracking(async () => {
      throw failure
    }, record)

    await expect(tracked(`${BASE}/rest/v1/notes`)).rejects.toBe(failure)
    expect(record).toHaveBeenCalledWith({
      endpoint: 'rest/v1/notes',
      method: 'GET',
      status: 0,
      errorCode: 'network_error',
      errorMessage: 'Failed to fetch',
    })
  })

  it('does not record a request the app cancelled itself', async () => {
    const record = vi.fn()
    const controller = new AbortController()
    controller.abort()
    const tracked = withRequestTracking(async () => {
      throw new DOMException('Aborted', 'AbortError')
    }, record)

    await expect(tracked(`${BASE}/rest/v1/notes`, { signal: controller.signal })).rejects.toThrow()
    expect(record).not.toHaveBeenCalled()
  })

  it('never lets a tracking failure break the request', async () => {
    const response = jsonResponse(200, {})
    const tracked = withRequestTracking(async () => response, () => {
      throw new Error('tracking broke')
    })

    await expect(tracked(`${BASE}/rest/v1/notes`)).resolves.toBe(response)
  })
})
