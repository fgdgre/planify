import { createAdminClient } from '../_shared/google.ts'
import { syncAccountEvents } from '../_shared/google-sync.ts'
import { HttpError, errorResponse, jsonResponse } from '../_shared/http.ts'

const CRON_SECRET_HEADER = 'x-cron-secret'

async function requireCronSecret(req: Request, admin: ReturnType<typeof createAdminClient>) {
  const candidate = req.headers.get(CRON_SECRET_HEADER)
  if (!candidate) throw new HttpError(401, 'unauthorized')

  const { data: valid, error } = await admin.rpc('verify_cron_secret', { candidate })
  if (error) throw new HttpError(500, 'db_error', error.message)
  if (valid !== true) throw new HttpError(401, 'unauthorized')
}

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') {
      throw new HttpError(405, 'method_not_allowed')
    }

    const admin = createAdminClient()
    await requireCronSecret(req, admin)

    const { data: accounts, error } = await admin
      .from('google_accounts')
      .select('id, user_id')
      .eq('is_active', true)

    if (error) {
      throw new HttpError(500, 'db_error', error.message)
    }

    const results = []

    for (const account of accounts ?? []) {
      try {
        const { synced } = await syncAccountEvents(account.id, account.user_id)
        results.push({ accountId: account.id, ok: true, synced })
      } catch (accountError) {
        const code = accountError instanceof HttpError ? accountError.code : 'sync_failed'
        results.push({ accountId: account.id, ok: false, error: code })
      }
    }

    return jsonResponse({ accounts: results.length, failed: results.filter((r) => !r.ok).length, results })
  } catch (error) {
    return errorResponse(error)
  }
})
