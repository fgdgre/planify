import { isPushEndpoint, readSubscription, sendPush } from '../_shared/browser-push.ts'
import {
  connectBrowser,
  findBrowser,
  readBrowserStatus,
  readPushKeys,
  removeBrowser,
  saveBrowserNotificationTypes,
} from '../_shared/browser-store.ts'
import { buildCorsHeaders } from '../_shared/cors.ts'
import { createAdminClient, requireUser } from '../_shared/google.ts'
import { HttpError, errorResponse, jsonResponse, readJsonBody, requireUuid } from '../_shared/http.ts'
import { getDefaultAppOrigin } from '../_shared/origins.ts'
import { normalizeNotificationTypes } from '../_shared/telegram-link.ts'

const TEST_TTL_SECONDS = 60
const LABEL_RE = /^[A-Za-z0-9 .]{1,40}$/

type Body = {
  action?: unknown
  endpoint?: unknown
  subscription?: unknown
  label?: unknown
  browserId?: unknown
  notificationTypes?: unknown
}

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    if (req.method !== 'POST') throw new HttpError(405, 'method_not_allowed')

    const { user } = await requireUser(req.headers.get('Authorization'))
    const admin = createAdminClient()
    const body = await readJsonBody<Body>(req)
    let endpoint = isPushEndpoint(body.endpoint) ? body.endpoint : null

    if (body.action === 'connect') {
      const address = readSubscription(body.subscription)
      if (!address) throw new HttpError(400, 'invalid_subscription')

      const label = typeof body.label === 'string' && LABEL_RE.test(body.label) ? body.label : 'Browser'
      await connectBrowser(admin, user.id, address, label)
      endpoint = address.endpoint
    } else if (body.action === 'disconnect') {
      if (body.browserId !== undefined) await removeBrowser(admin, user.id, { id: requireUuid(body.browserId) })
      else if (endpoint) await removeBrowser(admin, user.id, { endpoint })
      else throw new HttpError(400, 'invalid_request')
    } else if (body.action === 'set_notifications') {
      const types = normalizeNotificationTypes(body.notificationTypes)
      if (!types) throw new HttpError(400, 'invalid_notification_types')
      await saveBrowserNotificationTypes(admin, user.id, types)
    } else if (body.action === 'test') {
      const link = endpoint && await findBrowser(admin, user.id, endpoint)
      if (!link) throw new HttpError(404, 'browser_not_connected')

      const result = await sendPush(
        readPushKeys(),
        link,
        { title: 'It works', body: 'Planify can reach this browser.', url: `${getDefaultAppOrigin()}/app/settings/`, tag: 'test' },
        TEST_TTL_SECONDS,
      )
      if (result === 'gone') {
        await removeBrowser(admin, user.id, { id: link.link_id })
        throw new HttpError(404, 'browser_not_connected')
      }
      if (result === 'failed') throw new HttpError(502, 'push_unavailable')
    } else if (body.action !== 'status') {
      throw new HttpError(400, 'invalid_request')
    }

    return jsonResponse(await readBrowserStatus(admin, user.id, endpoint), { headers: cors })
  } catch (error) {
    return errorResponse(error, cors)
  }
})
