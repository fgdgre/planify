export type TokenClaims = { clientId: string | null; expiresAt: number | null }

const decodePart = (part: string): unknown => {
  const binary = atob(part.replaceAll('-', '+').replaceAll('_', '/'))
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))))
}

export function readTokenClaims(token: string): TokenClaims | null {
  try {
    const claims = decodePart(token.split('.')[1] ?? '')
    if (!claims || typeof claims !== 'object') return null

    const { client_id: clientId, exp } = claims as { client_id?: unknown; exp?: unknown }

    return {
      clientId: typeof clientId === 'string' && clientId ? clientId : null,
      expiresAt: typeof exp === 'number' ? exp : null,
    }
  } catch {
    return null
  }
}
