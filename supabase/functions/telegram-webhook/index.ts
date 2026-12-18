import { createAdminClient, getEnv } from '../_shared/google.ts'
import { HttpError, errorResponse, jsonResponse } from '../_shared/http.ts'
import { getDefaultAppOrigin } from '../_shared/origins.ts'
import { sendMessage } from '../_shared/telegram-api.ts'
import { handleUpdate } from '../_shared/telegram-bot.ts'
import { safeEqual } from '../_shared/telegram-link.ts'
import { createBotStore } from '../_shared/telegram-store.ts'

const SECRET_HEADER = 'X-Telegram-Bot-Api-Secret-Token'

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') {
      throw new HttpError(405, 'method_not_allowed')
    }

    if (!safeEqual(req.headers.get(SECRET_HEADER) ?? '', getEnv('TELEGRAM_WEBHOOK_SECRET'))) {
      throw new HttpError(401, 'unauthorized')
    }

    const token = getEnv('TELEGRAM_BOT_TOKEN')
    const update = await req.json().catch(() => null)

    const outcome = await handleUpdate(update, {
      store: createBotStore(createAdminClient()),
      reply: async (chatId, message) => {
        await sendMessage(token, chatId, message)
      },
      appOrigin: getDefaultAppOrigin(),
      now: new Date(),
    })

    if (outcome === 'failed') {
      console.error('[telegram-webhook] could not handle an update')
    }

    return jsonResponse({ ok: true })
  } catch (error) {
    return errorResponse(error)
  }
})
