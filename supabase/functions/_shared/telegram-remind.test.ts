import { assertEquals } from 'jsr:@std/assert@1'
import type { OutgoingMessage } from './telegram-messages.ts'
import type { SendResult } from './telegram-api.ts'
import { type DueReminder, sendDueReminders } from './telegram-remind.ts'

const NOW = new Date('2026-12-18T11:48:00.000Z')
const APP = 'https://planify.example'

const due = (id: string, userId: string, chatId: number): DueReminder => ({
  event_id: id,
  user_id: userId,
  chat_id: chatId,
  lead_minutes: 15,
  title: `Event ${id}`,
  start_at: '2026-12-18T12:00:00.000Z',
  end_at: '2026-12-18T12:30:00.000Z',
  meeting_url: null,
  location: null,
  time_zone: 'Europe/Kyiv',
  note_title: null,
  note_content: null,
  organizer: null,
  account_name: null,
  account_email: null,
  message_details: ['location', 'meeting', 'notes'],
})

const setup = (
  reminders: DueReminder[],
  answers: Record<number, SendResult | SendResult[]> = {},
  recordFails = false,
  appOrigin = APP,
  isTimeUp: (log: string[]) => boolean = () => false,
) => {
  const log: string[] = []
  const sent: { chatId: number; message: OutgoingMessage }[] = []

  return {
    log,
    sent,
    run: () =>
      sendDueReminders({
        now: NOW,
        appOrigin,
        isTimeUp: () => isTimeUp(log),
        store: {
          due: () => Promise.resolve(reminders),
          record: (reminder) => {
            log.push(`record:${reminder.event_id}`)
            return recordFails ? Promise.reject(new Error('db down')) : Promise.resolve()
          },
          removeLink: (userId) => {
            log.push(`unlink:${userId}`)
            return Promise.resolve()
          },
        },
        send: (chatId, message) => {
          log.push(`send:${chatId}`)
          sent.push({ chatId, message })
          const planned = answers[chatId]
          return Promise.resolve((Array.isArray(planned) ? planned.shift() : planned) ?? { ok: true })
        },
      }),
  }
}

Deno.test('each due reminder is sent and then recorded, in that order', async () => {
  const { run, log, sent } = setup([due('a', 'u1', 1), due('b', 'u2', 2)])

  assertEquals(await run(), { due: 2, sent: 2, blocked: 0, failed: 0, unrecorded: 0 })
  assertEquals(log, ['send:1', 'record:a', 'send:2', 'record:b'])
  assertEquals(sent[0]!.message.text.startsWith('<b>Event a</b>'), true)
})

Deno.test('nothing due means nothing is sent', async () => {
  const { run, log } = setup([])

  assertEquals(await run(), { due: 0, sent: 0, blocked: 0, failed: 0, unrecorded: 0 })
  assertEquals(log, [])
})

Deno.test('a failed send is not recorded, so the next run tries again', async () => {
  const { run, log } = setup([due('a', 'u1', 1), due('b', 'u2', 2)], { 1: { ok: false, reason: 'failed' } })

  assertEquals(await run(), { due: 2, sent: 1, blocked: 0, failed: 1, unrecorded: 0 })
  assertEquals(log, ['send:1', 'send:1', 'send:2', 'record:b'])
})

Deno.test('a chat that blocked the bot is disconnected and skipped for its other events', async () => {
  const { run, log } = setup([due('a', 'u1', 1), due('b', 'u1', 1), due('c', 'u2', 2)], { 1: { ok: false, reason: 'blocked' } })

  assertEquals(await run(), { due: 3, sent: 1, blocked: 1, failed: 0, unrecorded: 0 })
  assertEquals(log, ['send:1', 'unlink:u1', 'send:2', 'record:c'])
})

Deno.test('a rate limit stops the run and leaves the rest for the next one', async () => {
  const { run, log } = setup([due('a', 'u1', 1), due('b', 'u2', 2), due('c', 'u3', 3)], { 2: { ok: false, reason: 'rate_limited' } })

  assertEquals(await run(), { due: 3, sent: 1, blocked: 0, failed: 2, unrecorded: 0 })
  assertEquals(log, ['send:1', 'record:a', 'send:2'])
})

Deno.test('a reminder that was sent but could not be recorded is counted and the run goes on', async () => {
  const { run, log } = setup([due('a', 'u1', 1), due('b', 'u2', 2)], {}, true)

  assertEquals(await run(), { due: 2, sent: 2, blocked: 0, failed: 0, unrecorded: 2 })
  assertEquals(log, ['send:1', 'record:a', 'send:2', 'record:b'])
})

Deno.test('a reminder Telegram refuses is sent again as plain text, without buttons and formatting', async () => {
  const withLink = { ...due('a', 'u1', 1), meeting_url: 'https://meet.example/a' }
  const { run, log, sent } = setup([withLink], { 1: [{ ok: false, reason: 'failed' }, { ok: true }] })

  assertEquals(await run(), { due: 1, sent: 1, blocked: 0, failed: 0, unrecorded: 0 })
  assertEquals(log, ['send:1', 'send:1', 'record:a'])
  assertEquals(sent[0]!.message.buttons?.length, 2)
  assertEquals(sent[0]!.message.text.includes('<b>'), true)
  assertEquals(sent[1]!.message, { text: sent[0]!.message.text.replaceAll(/<\/?b>/g, '') })
})

Deno.test('a reminder without buttons is not sent twice after a failure', async () => {
  const { run, log } = setup([due('a', 'u1', 1)], { 1: { ok: false, reason: 'failed' } }, false, 'http://localhost:3000')

  assertEquals((await run()).failed, 1)
  assertEquals(log, ['send:1'])
})

Deno.test('a run that takes too long stops, so the next one cannot send the same again', async () => {
  const { run, log } = setup([due('a', 'u1', 1), due('b', 'u2', 2)], {}, false, APP, (log) => log.includes('record:a'))

  assertEquals(await run(), { due: 2, sent: 1, blocked: 0, failed: 0, unrecorded: 0 })
  assertEquals(log, ['send:1', 'record:a'])
})
