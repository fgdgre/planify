/// <reference lib="deno.ns" />

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.97.0'
import { readTokenClaims } from './assistant-token.ts'
import { HttpError } from './http.ts'

export function getEnv(name: string): string {
  const value = Deno.env.get(name)
  if (!value) {
    // Logged server-side only; the client sees a generic 500.
    throw new HttpError(500, 'server_misconfigured', `Missing env variable: ${name}`)
  }
  return value
}

export function createAdminClient() {
  return createClient(
    getEnv('SUPABASE_URL'),
    getEnv('SUPABASE_SERVICE_ROLE_KEY')
  )
}

export function createUserClient(authHeader: string) {
  return createClient(
    getEnv('SUPABASE_URL'),
    getEnv('SUPABASE_ANON_KEY'),
    {
      global: {
        headers: {
          Authorization: authHeader,
        },
      },
    }
  )
}

/** Verifies the caller's JWT and returns the user. Throws 401 otherwise. */
export async function requireUser(authHeader: string | null) {
  if (!authHeader) {
    throw new HttpError(401, 'unauthorized')
  }

  const supabase = createUserClient(authHeader)

  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user) {
    throw new HttpError(401, 'unauthorized')
  }

  if (readTokenClaims(authHeader.replace(/^Bearer\s+/i, ''))?.clientId !== null) {
    throw new HttpError(403, 'assistant_not_allowed')
  }

  return { user: data.user, supabase }
}

export const GOOGLE_NOT_SET_UP = 'google_not_set_up'

export function requireGoogleSetup() {
  if (!Deno.env.get('GOOGLE_CLIENT_ID') || !Deno.env.get('GOOGLE_CLIENT_SECRET')) throw new HttpError(503, GOOGLE_NOT_SET_UP)
}

export function buildGoogleAuthUrl(state: string) {
  const clientId = getEnv('GOOGLE_CLIENT_ID')
  const redirectUri = getEnv('GOOGLE_REDIRECT_URI')

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    access_type: 'offline',
    include_granted_scopes: 'true',
    prompt: 'consent select_account',
    scope: [
      'https://www.googleapis.com/auth/calendar.readonly',
      'https://www.googleapis.com/auth/calendar.events',
      'openid',
      'email',
      'profile',
    ].join(' '),
    state,
  })

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}

export async function exchangeCodeForTokens(code: string) {
  const clientId = getEnv('GOOGLE_CLIENT_ID')
  const clientSecret = getEnv('GOOGLE_CLIENT_SECRET')
  const redirectUri = getEnv('GOOGLE_REDIRECT_URI')

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  })

  const json = await response.json()

  if (!response.ok) {
    // Google's error JSON stays in the function logs, never in the HTTP response.
    throw new HttpError(502, 'google_token_exchange_failed', `Google token exchange failed: ${JSON.stringify(json)}`)
  }

  return json as {
    access_token: string
    expires_in: number
    refresh_token?: string
    scope?: string
    token_type: string
    id_token?: string
  }
}

export const RECONNECT_NEEDED = 'google_reconnect_needed'

export async function refreshAccessToken(refreshToken: string) {
  const clientId = getEnv('GOOGLE_CLIENT_ID')
  const clientSecret = getEnv('GOOGLE_CLIENT_SECRET')

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  })

  const json = await response.json()

  if (json.error === 'invalid_grant') {
    throw new HttpError(409, RECONNECT_NEEDED, `Google refused the refresh token: ${JSON.stringify(json)}`)
  }

  if (!response.ok) {
    throw new HttpError(502, 'google_token_refresh_failed', `Google token refresh failed: ${JSON.stringify(json)}`)
  }

  return json as {
    access_token: string
    expires_in: number
    scope?: string
    token_type: string
  }
}

export async function getGoogleProfile(accessToken: string) {
  const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })

  const json = await response.json()

  if (!response.ok) {
    throw new HttpError(502, 'google_profile_failed', `Failed to fetch Google profile: ${JSON.stringify(json)}`)
  }

  return json as {
    id: string
    email: string
    name?: string
    picture?: string
  }
}

/**
 * Loads the Google account with the service-role client (the only client that
 * may read token columns) and refreshes the access token when it is about to
 * expire.
 *
 * `ownerUserId` is mandatory: the account must belong to the calling user.
 * Callers should still do their own ownership check through the user client
 * first (RLS), this is the second line of defence.
 */
export async function ensureFreshAccessToken(googleAccountId: string, ownerUserId: string) {
  requireGoogleSetup()
  const supabase = createAdminClient()

  const { data: account, error } = await supabase
    .from('google_accounts')
    .select('*')
    .eq('id', googleAccountId)
    .maybeSingle()

  if (error) {
    throw new HttpError(500, 'db_error', error.message)
  }

  if (!account || account.user_id !== ownerUserId) {
    throw new HttpError(404, 'google_account_not_found')
  }

  const expiresAt = new Date(account.expires_at).getTime()
  const now = Date.now()
  const bufferMs = 60 * 1000

  if (expiresAt > now + bufferMs) {
    return {
      accessToken: account.access_token as string,
      account,
    }
  }

  const refreshed = await refreshAccessToken(account.refresh_token).catch(async (refreshError) => {
    if (refreshError instanceof HttpError && refreshError.code === RECONNECT_NEEDED) {
      await supabase
        .from('google_accounts')
        .update({ reconnect_needed_at: new Date().toISOString() })
        .eq('id', googleAccountId)
        .is('reconnect_needed_at', null)
    }

    throw refreshError
  })

  const newExpiresAt = new Date(Date.now() + refreshed.expires_in * 1000).toISOString()

  const { error: updateError } = await supabase
    .from('google_accounts')
    .update({
      access_token: refreshed.access_token,
      expires_at: newExpiresAt,
      updated_at: new Date().toISOString(),
      scopes: refreshed.scope ? refreshed.scope.split(' ') : account.scopes,
      reconnect_needed_at: null,
    })
    .eq('id', googleAccountId)
    .eq('user_id', ownerUserId)

  if (updateError) {
    throw new HttpError(500, 'db_error', updateError.message)
  }

  return {
    accessToken: refreshed.access_token,
    account: {
      ...account,
      access_token: refreshed.access_token,
      expires_at: newExpiresAt,
    },
  }
}
