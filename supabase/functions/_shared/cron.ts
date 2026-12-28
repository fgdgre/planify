import type { createAdminClient } from './google.ts'
import { HttpError } from './http.ts'

const CRON_SECRET_HEADER = 'x-cron-secret'
const RUN_LIMIT_MS = 40_000

export const createRunLimit = (now = Date.now) => {
  const end = now() + RUN_LIMIT_MS
  return () => now() > end
}

export async function requireCronSecret(req: Request, admin: ReturnType<typeof createAdminClient>) {
  const candidate = req.headers.get(CRON_SECRET_HEADER)
  if (!candidate) throw new HttpError(401, 'unauthorized')

  const { data: valid, error } = await admin.rpc('verify_cron_secret', { candidate })
  if (error) throw new HttpError(500, 'db_error', error.message)
  if (valid !== true) throw new HttpError(401, 'unauthorized')
}
