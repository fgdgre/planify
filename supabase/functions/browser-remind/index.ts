import { sendPush } from '../_shared/browser-push.ts'
import { sendDueToBrowsers } from '../_shared/browser-remind.ts'
import { createBrowserStore, readPushKeys } from '../_shared/browser-store.ts'
import { createRunLimit, requireCronSecret } from '../_shared/cron.ts'
import { createAdminClient } from '../_shared/google.ts'
import { HttpError, errorResponse, jsonResponse } from '../_shared/http.ts'
import { getDefaultAppOrigin } from '../_shared/origins.ts'

Deno.serve(async (req) => {
  const isTimeUp = createRunLimit()

  try {
    if (req.method !== 'POST') throw new HttpError(405, 'method_not_allowed')

    const admin = createAdminClient()
    await requireCronSecret(req, admin)
    const keys = readPushKeys()

    return jsonResponse(await sendDueToBrowsers({
      store: createBrowserStore(admin),
      send: (link, message, ttl) => sendPush(keys, link, message, ttl),
      appOrigin: getDefaultAppOrigin(),
      now: new Date(),
      isTimeUp,
    }))
  } catch (error) {
    return errorResponse(error)
  }
})
