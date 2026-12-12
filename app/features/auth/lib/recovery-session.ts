export const RECOVERY_SESSION_MAX_AGE_SECONDS = 60 * 60

type AmrEntry = { method?: unknown; timestamp?: unknown }

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1]
  if (!part) return null

  try {
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    const json = decodeURIComponent(
      Array.from(atob(padded), (char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''),
    )
    const payload = JSON.parse(json)
    return payload && typeof payload === 'object' ? payload : null
  } catch {
    return null
  }
}

export function isRecoverySession(accessToken: string | null | undefined, nowMs: number = Date.now()): boolean {
  if (!accessToken) return false

  const payload = decodeJwtPayload(accessToken)
  const amr = payload?.amr
  if (!Array.isArray(amr)) return false

  const nowSeconds = Math.floor(nowMs / 1000)

  return (amr as AmrEntry[]).some((entry) => {
    if (!entry || entry.method !== 'recovery' || typeof entry.timestamp !== 'number') return false
    const age = nowSeconds - entry.timestamp
    return age >= -60 && age <= RECOVERY_SESSION_MAX_AGE_SECONDS
  })
}
