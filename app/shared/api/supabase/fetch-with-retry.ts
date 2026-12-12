const MAX_ATTEMPTS = 3
const BACKOFF_STEP_MS = 100

function describeRequest(req: RequestInfo | URL, init?: RequestInit): string {
  const method = init?.method ?? (req instanceof Request ? req.method : 'GET')
  const raw = req instanceof Request ? req.url : String(req)

  try {
    const url = new URL(raw, 'http://localhost')
    return `${method} ${url.pathname}`
  } catch {
    return method
  }
}

/**
 * `fetch` that retries transient network failures (3 attempts, linear backoff).
 * Aborted requests are rethrown immediately: retrying them would defeat the abort.
 */
export async function fetchWithRetry(req: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(req, init)
    } catch (error) {
      if (init?.signal?.aborted) {
        throw error
      }
      if (attempt === MAX_ATTEMPTS) {
        console.error(`Request failed after ${MAX_ATTEMPTS} attempts: ${describeRequest(req, init)}`)
        throw error
      }
      console.warn(`Retrying fetch attempt ${attempt + 1} for request: ${describeRequest(req, init)}`)
      await new Promise((resolve) => setTimeout(resolve, BACKOFF_STEP_MS * attempt))
    }
  }
}
