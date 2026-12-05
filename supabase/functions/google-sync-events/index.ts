import { createAdminClient, requireUser } from '../_shared/google.ts'
import { syncAccountEvents } from '../_shared/google-sync.ts'
import { buildCorsHeaders } from '../_shared/cors.ts'
import { HttpError, errorResponse, jsonResponse, readJsonBody, requireUuid } from '../_shared/http.ts'

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req)

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors })
  }

  try {
    if (req.method !== 'POST') {
      throw new HttpError(405, 'method_not_allowed')
    }

    const { user, supabase: supabaseUser } = await requireUser(req.headers.get('Authorization'))

    const body = await readJsonBody<{ googleAccountId?: unknown }>(req)
    const googleAccountId = requireUuid(body.googleAccountId)

    // Ownership check through the user client (RLS): the account must be the
    // caller's own. Without this any logged-in user could sync and read the
    // cached events of someone else's account by guessing its id.
    const { data: ownedAccount, error: ownedError } = await supabaseUser
      .from('google_accounts')
      .select('id')
      .eq('id', googleAccountId)
      .maybeSingle()

    if (ownedError) {
      throw new HttpError(500, 'db_error', ownedError.message)
    }

    if (!ownedAccount) {
      throw new HttpError(404, 'google_account_not_found')
    }

    const { synced, timeMin, timeMax } = await syncAccountEvents(googleAccountId, user.id)
    const admin = createAdminClient()

    const { data: events, error: selectError } = await admin
      .from('calendar_events')
      .select('*')
      .eq('google_account_id', googleAccountId)
      .eq('user_id', user.id)
      .gte('start_at', timeMin)
      .lte('end_at', timeMax)
      .order('start_at', { ascending: true })

    if (selectError) {
      throw new HttpError(500, 'db_error', selectError.message)
    }

    return jsonResponse({ synced, events: events ?? [] }, { headers: cors })
  } catch (error) {
    return errorResponse(error, cors)
  }
})
