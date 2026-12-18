import { requireCronSecret } from '../_shared/cron.ts'
import { createAdminClient, getEnv } from '../_shared/google.ts'
import { HttpError, errorResponse, jsonResponse } from '../_shared/http.ts'
import { getDefaultAppOrigin } from '../_shared/origins.ts'
import { sendMessage } from '../_shared/telegram-api.ts'
import { sendDueReminders } from '../_shared/telegram-remind.ts'
import { createReminderStore } from '../_shared/telegram-store.ts'

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') {
      throw new HttpError(405, 'method_not_allowed')
    }

    const admin = createAdminClient()
    await requireCronSecret(req, admin)

    const run = await sendDueReminders({
      store: createReminderStore(admin),
      send: (chatId, message) => sendMessage(getEnv('TELEGRAM_BOT_TOKEN'), chatId, message),
      appOrigin: getDefaultAppOrigin(),
      now: new Date(),
    })

    return jsonResponse(run)
  } catch (error) {
    return errorResponse(error)
  }
})
