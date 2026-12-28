import { type BrowserNews, type BrowserReminder, newsMessage, reminderMessage } from './browser-messages.ts'
import type { BrowserAddress, PushMessage, PushResult } from './browser-push.ts'

export type BrowserLink = BrowserAddress & { link_id: string }
export type DueBrowserReminder = BrowserLink & BrowserReminder
export type DueBrowserNews = BrowserLink & BrowserNews

export interface BrowserStore {
  dueReminders(): Promise<DueBrowserReminder[]>
  dueNews(): Promise<DueBrowserNews[]>
  recordReminder(reminder: DueBrowserReminder): Promise<void>
  recordNews(linkId: string, notificationIds: string[]): Promise<void>
  removeLink(linkId: string): Promise<void>
}

export type BrowserRun = { sent: number; gone: number; failed: number; unrecorded: number }

type Delivery = { link: BrowserLink; message: PushMessage; ttl: number; record(): Promise<void> }

const NEWS_TTL_SECONDS = 12 * 3600
const SHORTEST_TTL_SECONDS = 60

const groupByBrowser = (items: DueBrowserNews[]) => {
  const groups = new Map<string, DueBrowserNews[]>()
  for (const item of items) groups.set(item.link_id, [...(groups.get(item.link_id) ?? []), item])

  return [...groups.values()]
}

export async function sendDueToBrowsers({ store, send, appOrigin, now, isTimeUp }: {
  store: BrowserStore
  send(link: BrowserLink, message: PushMessage, ttl: number): Promise<PushResult>
  appOrigin: string
  now: Date
  isTimeUp?: () => boolean
}): Promise<BrowserRun> {
  const [reminders, news] = await Promise.all([store.dueReminders(), store.dueNews()])
  const run: BrowserRun = { sent: 0, gone: 0, failed: 0, unrecorded: 0 }
  const gone = new Set<string>()

  const deliveries: Delivery[] = [
    ...reminders.map((reminder) => ({
      link: reminder,
      message: reminderMessage(reminder, appOrigin),
      ttl: Math.max(SHORTEST_TTL_SECONDS, Math.ceil((Date.parse(reminder.start_at) - now.getTime()) / 1000)),
      record: () => store.recordReminder(reminder),
    })),
    ...groupByBrowser(news).map((items) => ({
      link: items[0]!,
      message: newsMessage(items, appOrigin),
      ttl: NEWS_TTL_SECONDS,
      record: () => store.recordNews(items[0]!.link_id, items.map((item) => item.notification_id)),
    })),
  ]

  for (const { link, message, ttl, record } of deliveries) {
    if (isTimeUp?.()) break
    if (gone.has(link.link_id)) continue

    const result = await send(link, message, ttl)

    if (result === 'sent') {
      run.sent += 1
      await record().catch(() => {
        run.unrecorded += 1
      })
    } else if (result === 'gone') {
      run.gone += 1
      gone.add(link.link_id)
      await store.removeLink(link.link_id).catch(() => undefined)
    } else {
      run.failed += 1
    }
  }

  return run
}
