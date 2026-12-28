import { generateRequestDetails } from 'npm:web-push@4.0.0'

export type BrowserAddress = { endpoint: string; p256dh: string; auth: string }
export type PushKeys = { publicKey: string; privateKey: string; subject: string }
export type PushMessage = { title: string; body: string; url: string; tag: string; joinUrl?: string }
export type PushResult = 'sent' | 'gone' | 'failed'

const PUSH_SERVICES = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
  /^web\.push\.apple\.com$/,
]
const ENDPOINT_MAX_LENGTH = 1000
const PUBLIC_KEY_RE = /^[A-Za-z0-9_-]{87}$/
const AUTH_RE = /^[A-Za-z0-9_-]{22}$/
const REQUEST_TIMEOUT_MS = 10_000

export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > ENDPOINT_MAX_LENGTH) return false

  try {
    const { protocol, hostname, port, username, password } = new URL(value)
    return protocol === 'https:' && !port && !username && !password && PUSH_SERVICES.some((service) => service.test(hostname))
  } catch {
    return false
  }
}

export function readSubscription(value: unknown): BrowserAddress | null {
  const { endpoint, keys } = (value ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }
  const { p256dh, auth } = keys ?? {}

  if (!isPushEndpoint(endpoint)) return null
  if (typeof p256dh !== 'string' || !PUBLIC_KEY_RE.test(p256dh)) return null
  if (typeof auth !== 'string' || !AUTH_RE.test(auth)) return null

  return { endpoint, p256dh, auth }
}

export async function sendPush(
  { publicKey, privateKey, subject }: PushKeys,
  { endpoint, p256dh, auth }: BrowserAddress,
  message: PushMessage,
  ttl: number,
  fetchImpl: typeof fetch = fetch,
): Promise<PushResult> {
  try {
    const { method, headers, body } = generateRequestDetails({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
      TTL: ttl,
      urgency: 'high',
      vapidDetails: { subject, publicKey, privateKey },
    })
    const response = await fetchImpl(endpoint, {
      method,
      headers: headers as Record<string, string>,
      body: body as unknown as BodyInit,
      redirect: 'manual',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    await response.body?.cancel()

    if (response.ok) return 'sent'
    return response.status === 404 || response.status === 410 ? 'gone' : 'failed'
  } catch {
    return 'failed'
  }
}
