import { assertEquals } from 'jsr:@std/assert@1'
import type { PushMessage, PushResult } from './browser-push.ts'
import { type DueBrowserNews, type DueBrowserReminder, sendDueToBrowsers } from './browser-remind.ts'

const NOW = new Date('2026-12-18T11:48:00.000Z')
const APP = 'https://planify.example'

const address = (link: string) => ({ link_id: link, endpoint: `https://fcm.googleapis.com/${link}`, p256dh: 'key', auth: 'secret' })
const shown = { title: 'Event', time_zone: 'Europe/Kyiv', clock: null }

const reminder = (event: string, link: string): DueBrowserReminder => ({
  ...address(link), ...shown, event_id: event, lead_minutes: 15, start_at: '2026-12-18T12:00:00.000Z',
  meeting_url: null, location: null, account_name: null, message_details: [],
})
const news = (id: string, link: string): DueBrowserNews => ({
  ...address(link), ...shown, notification_id: id, type: 'event_invited', description: null, event_id: null,
  start_at: null, all_day: false, occurrence_count: null,
})

const setup = (due: { reminders?: DueBrowserReminder[]; news?: DueBrowserNews[] }, answers: Record<string, PushResult> = {}, recordFails = false, isTimeUp: (log: string[]) => boolean = () => false) => {
  const log: string[] = []
  const messages: { link: string; message: PushMessage; ttl: number }[] = []
  const recorded = (line: string) => {
    log.push(line)
    return recordFails ? Promise.reject(new Error('db down')) : Promise.resolve()
  }

  return {
    log,
    messages,
    run: () => sendDueToBrowsers({
      now: NOW,
      appOrigin: APP,
      isTimeUp: () => isTimeUp(log),
      store: {
        dueReminders: () => Promise.resolve(due.reminders ?? []),
        dueNews: () => Promise.resolve(due.news ?? []),
        recordReminder: (item) => recorded(`reminder:${item.event_id}:${item.link_id}`),
        recordNews: (link, ids) => recorded(`news:${ids.join('+')}:${link}`),
        removeLink: (link) => {
          log.push(`remove:${link}`)
          return Promise.resolve()
        },
      },
      send: (link, message, ttl) => {
        log.push(`send:${link.link_id}`)
        messages.push({ link: link.link_id, message, ttl })
        return Promise.resolve(answers[link.link_id] ?? 'sent')
      },
    }),
  }
}

Deno.test('every browser gets the reminder and each one is recorded after it was sent', async () => {
  const { run, log } = setup({ reminders: [reminder('a', 'home'), reminder('a', 'work')] })

  assertEquals(await run(), { sent: 2, gone: 0, failed: 0, unrecorded: 0 })
  assertEquals(log, ['send:home', 'reminder:a:home', 'send:work', 'reminder:a:work'])
})

Deno.test('a reminder is thrown away when the event starts, news after twelve hours', async () => {
  const { run, messages } = setup({ reminders: [reminder('a', 'home')], news: [news('n1', 'home')] })
  await run()

  assertEquals(messages.map(({ ttl }) => ttl), [12 * 60, 12 * 3600])
})

Deno.test('several changes for one browser are one notification', async () => {
  const { run, log, messages } = setup({ news: [news('n1', 'home'), news('n1', 'work'), news('n2', 'home')] })
  await run()

  assertEquals(log, ['send:home', 'news:n1+n2:home', 'send:work', 'news:n1:work'])
  assertEquals(messages[0]!.message.title, '2 updates in Planify')
})

Deno.test('a browser that is gone is removed once and gets nothing else, the others still do', async () => {
  const { run, log } = setup({ reminders: [reminder('a', 'old'), reminder('b', 'old'), reminder('a', 'home')], news: [news('n1', 'old')] }, { old: 'gone' })

  assertEquals(await run(), { sent: 1, gone: 1, failed: 0, unrecorded: 0 })
  assertEquals(log, ['send:old', 'remove:old', 'send:home', 'reminder:a:home'])
})

Deno.test('what failed is not recorded, so the next run tries again', async () => {
  const { run, log } = setup({ reminders: [reminder('a', 'home')] }, { home: 'failed' })

  assertEquals(await run(), { sent: 0, gone: 0, failed: 1, unrecorded: 0 })
  assertEquals(log, ['send:home'])
})

Deno.test('a failed record does not stop the run', async () => {
  const { run } = setup({ reminders: [reminder('a', 'home'), reminder('b', 'home')] }, {}, true)

  assertEquals(await run(), { sent: 2, gone: 0, failed: 0, unrecorded: 2 })
})

Deno.test('a run that takes too long stops, so the next one cannot send the same again', async () => {
  const { run, log } = setup({ reminders: [reminder('a', 'home'), reminder('b', 'home')] }, {}, false, (log) => log.includes('reminder:a:home'))

  assertEquals((await run()).sent, 1)
  assertEquals(log, ['send:home', 'reminder:a:home'])
})
