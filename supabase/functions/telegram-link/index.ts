import { buildCorsHeaders } from '../_shared/cors.ts'
import { createAdminClient, getEnv, requireUser } from '../_shared/google.ts'
import { HttpError, errorResponse, jsonResponse, readJsonBody } from '../_shared/http.ts'
import { getBotUsername } from '../_shared/telegram-api.ts'
import {
  buildDeepLink,
  createLinkToken,
  hashLinkToken,
  linkTokenExpiry,
  normalizeLeadMinutes,
  normalizeMessageDetails,
  normalizeNotificationTypes,
} from '../_shared/telegram-link.ts'
import {
  readLinkStatus,
  removeLink,
  saveLeadMinutes,
  saveLinkToken,
  saveMessageDetails,
  saveNotificationTypes,
} from '../_shared/telegram-store.ts'

let cachedBotUsername: string | null = null

const botUsername = async () => {
  cachedBotUsername ??= await getBotUsername(getEnv('TELEGRAM_BOT_TOKEN'))
  if (!cachedBotUsername) throw new HttpError(502, 'telegram_unavailable')

  return cachedBotUsername
}

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req)

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors })
  }

  try {
    if (req.method !== 'GET' && req.method !== 'POST') {
      throw new HttpError(405, 'method_not_allowed')
    }

    const { user } = await requireUser(req.headers.get('Authorization'))
    const admin = createAdminClient()

    if (req.method === 'GET') {
      return jsonResponse(await readLinkStatus(admin, user.id), { headers: cors })
    }

    const body = await readJsonBody<{
      action?: unknown
      leadMinutes?: unknown
      messageDetails?: unknown
      notificationTypes?: unknown
    }>(req)

    if (body.action === 'connect') {
      const username = await botUsername()
      const token = createLinkToken()
      const expiresAt = linkTokenExpiry(new Date())

      await saveLinkToken(admin, user.id, await hashLinkToken(token), expiresAt)

      return jsonResponse({ url: buildDeepLink(username, token), expiresAt: expiresAt.toISOString() }, { headers: cors })
    }

    if (body.action === 'set_leads') {
      const leadMinutes = normalizeLeadMinutes(body.leadMinutes)
      if (!leadMinutes) throw new HttpError(400, 'invalid_lead_minutes')

      await saveLeadMinutes(admin, user.id, leadMinutes)

      return jsonResponse(await readLinkStatus(admin, user.id), { headers: cors })
    }

    if (body.action === 'set_details') {
      const details = normalizeMessageDetails(body.messageDetails)
      if (!details) throw new HttpError(400, 'invalid_message_details')

      await saveMessageDetails(admin, user.id, details)

      return jsonResponse(await readLinkStatus(admin, user.id), { headers: cors })
    }

    if (body.action === 'set_notifications') {
      const types = normalizeNotificationTypes(body.notificationTypes)
      if (!types) throw new HttpError(400, 'invalid_notification_types')

      await saveNotificationTypes(admin, user.id, types)

      return jsonResponse(await readLinkStatus(admin, user.id), { headers: cors })
    }

    if (body.action === 'disconnect') {
      await removeLink(admin, user.id)

      return jsonResponse(await readLinkStatus(admin, user.id), { headers: cors })
    }

    throw new HttpError(400, 'invalid_request')
  } catch (error) {
    return errorResponse(error, cors)
  }
})
