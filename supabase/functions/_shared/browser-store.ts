import type { BrowserAddress, PushKeys } from './browser-push.ts'
import type { BrowserLink, BrowserStore, DueBrowserNews, DueBrowserReminder } from './browser-remind.ts'
import { type createAdminClient, getEnv } from './google.ts'
import { HttpError } from './http.ts'
import { getDefaultAppOrigin } from './origins.ts'
import { DEFAULT_NOTIFICATION_TYPES, type NotificationType } from './telegram-link.ts'

type Admin = ReturnType<typeof createAdminClient>

export type BrowserStatus = {
  publicKey: string
  browsers: { id: string; label: string; isThis: boolean }[]
  notificationTypes: string[]
}

const MAX_ROWS_PER_RUN = 500
const TOO_MANY_BROWSERS = 'too_many_browsers'

const ensure = (error: { message: string } | null) => {
  if (!error) return
  if (error.message.includes(TOO_MANY_BROWSERS)) throw new HttpError(409, TOO_MANY_BROWSERS)
  throw new HttpError(500, 'db_error', error.message)
}

export const readPushKeys = (): PushKeys => ({
  publicKey: getEnv('VAPID_PUBLIC_KEY'),
  privateKey: getEnv('VAPID_PRIVATE_KEY'),
  subject: getDefaultAppOrigin().replace(/^http:/, 'https:'),
})

export async function readBrowserStatus(admin: Admin, userId: string, endpoint: unknown): Promise<BrowserStatus> {
  const [links, settings] = await Promise.all([
    admin.from('browser_links').select('id, label, endpoint').eq('user_id', userId).order('created_at'),
    admin.from('browser_settings').select('notification_types').eq('user_id', userId).maybeSingle(),
  ])
  ensure(links.error)
  ensure(settings.error)

  return {
    publicKey: getEnv('VAPID_PUBLIC_KEY'),
    browsers: (links.data ?? []).map((link) => ({ id: link.id, label: link.label, isThis: link.endpoint === endpoint })),
    notificationTypes: settings.data?.notification_types ?? DEFAULT_NOTIFICATION_TYPES,
  }
}

export async function connectBrowser(admin: Admin, userId: string, address: BrowserAddress, label: string): Promise<void> {
  const { error } = await admin.rpc('connect_browser', {
    owner_id: userId,
    browser_endpoint: address.endpoint,
    browser_p256dh: address.p256dh,
    browser_auth: address.auth,
    browser_label: label,
  })
  ensure(error)
}

export async function findBrowser(admin: Admin, userId: string, endpoint: string): Promise<BrowserLink | null> {
  const { data, error } = await admin
    .from('browser_links')
    .select('link_id:id, endpoint, p256dh, auth')
    .eq('user_id', userId)
    .eq('endpoint', endpoint)
    .maybeSingle()
  ensure(error)

  return data as BrowserLink | null
}

export async function removeBrowser(admin: Admin, userId: string, by: { id: string } | { endpoint: string }): Promise<void> {
  const { error } = await admin.from('browser_links').delete().eq('user_id', userId).match(by)
  ensure(error)
}

export async function saveBrowserNotificationTypes(admin: Admin, userId: string, types: NotificationType[]): Promise<void> {
  const { error } = await admin
    .from('browser_settings')
    .upsert({ user_id: userId, notification_types: types }, { onConflict: 'user_id' })
  ensure(error)
}

export function createBrowserStore(admin: Admin): BrowserStore {
  return {
    async dueReminders() {
      const { data, error } = await admin.rpc('due_browser_reminders', { max_rows: MAX_ROWS_PER_RUN })
      ensure(error)
      return (data ?? []) as DueBrowserReminder[]
    },

    async dueNews() {
      const { data, error } = await admin.rpc('due_browser_news', { max_rows: MAX_ROWS_PER_RUN })
      ensure(error)
      return (data ?? []) as DueBrowserNews[]
    },

    async recordReminder(reminder) {
      const { error } = await admin.from('browser_reminders').upsert({
        link_id: reminder.link_id,
        event_id: reminder.event_id,
        event_start_at: reminder.start_at,
        lead_minutes: reminder.lead_minutes,
      })
      ensure(error)
    },

    async recordNews(linkId, notificationIds) {
      const { error } = await admin
        .from('browser_news')
        .upsert(notificationIds.map((id) => ({ link_id: linkId, notification_id: id })))
      ensure(error)
    },

    async removeLink(linkId) {
      const { error } = await admin.from('browser_links').delete().eq('id', linkId)
      ensure(error)
    },
  }
}
