import { createRunLimit, requireCronSecret } from '../_shared/cron.ts'
import { createAdminClient, getEnv } from '../_shared/google.ts'
import { HttpError, errorResponse, jsonResponse } from '../_shared/http.ts'
import { getDefaultAppOrigin } from '../_shared/origins.ts'
import { sendMessage } from '../_shared/telegram-api.ts'
import type { OutgoingMessage } from '../_shared/telegram-messages.ts'
import { sendDueNotifications } from '../_shared/telegram-notify.ts'
import { sendDueReminders } from '../_shared/telegram-remind.ts'
import { createNotificationStore, createReminderStore } from '../_shared/telegram-store.ts'

Deno.serve(async (req) => {
  const isTimeUp = createRunLimit()

  try {
    if (req.method !== 'POST') {
      throw new HttpError(405, 'method_not_allowed')
    }

    const admin = createAdminClient()
    await requireCronSecret(req, admin)

    const token = getEnv('TELEGRAM_BOT_TOKEN')
    const appOrigin = getDefaultAppOrigin()
    const send = (chatId: number, message: OutgoingMessage) => sendMessage(token, chatId, message)

    const reminders = await sendDueReminders({ store: createReminderStore(admin), send, appOrigin, now: new Date(), isTimeUp })
    const notifications = await sendDueNotifications({ store: createNotificationStore(admin), send, appOrigin, isTimeUp })

    return jsonResponse({ reminders, notifications })
  } catch (error) {
    return errorResponse(error)
  }
})
