import type { createAdminClient } from './google.ts'
import { HttpError } from './http.ts'

const CRON_SECRET_HEADER = 'x-cron-secret'

export async function requireCronSecret(req: Request, admin: ReturnType<typeof createAdminClient>) {
  const candidate = req.headers.get(CRON_SECRET_HEADER)
  if (!candidate) throw new HttpError(401, 'unauthorized')

  const { data: valid, error } = await admin.rpc('verify_cron_secret', { candidate })
  if (error) throw new HttpError(500, 'db_error', error.message)
  if (valid !== true) throw new HttpError(401, 'unauthorized')
}
