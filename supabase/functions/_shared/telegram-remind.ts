import type { SendResult } from './telegram-api.ts'
import { stripTags } from './telegram-note.ts'
import { type OutgoingMessage, type ReminderEvent, buildReminderMessage } from './telegram-messages.ts'

export type DueReminder = ReminderEvent & { user_id: string; chat_id: number; lead_minutes: number }

export interface ReminderStore {
  due(): Promise<DueReminder[]>
  record(reminder: DueReminder): Promise<void>
  removeLink(userId: string): Promise<void>
}

export type ReminderRun = { due: number; sent: number; blocked: number; failed: number; unrecorded: number }

type ReminderContext = {
  store: ReminderStore
  send(chatId: number, message: OutgoingMessage): Promise<SendResult>
  appOrigin: string
  now: Date
  isTimeUp?: () => boolean
}

export async function sendOrSimplify(
  send: (chatId: number, message: OutgoingMessage) => Promise<SendResult>,
  chatId: number,
  message: OutgoingMessage,
): Promise<SendResult> {
  const result = await send(chatId, message)
  if (result.ok || result.reason !== 'failed' || !message.buttons) return result

  return send(chatId, { text: stripTags(message.text) })
}

export async function sendDueReminders({ store, send, appOrigin, now, isTimeUp }: ReminderContext): Promise<ReminderRun> {
  const reminders = await store.due()
  const run: ReminderRun = { due: reminders.length, sent: 0, blocked: 0, failed: 0, unrecorded: 0 }
  const disconnected = new Set<string>()

  for (const [index, reminder] of reminders.entries()) {
    if (isTimeUp?.()) break
    if (disconnected.has(reminder.user_id)) continue

    const result = await sendOrSimplify(send, reminder.chat_id, buildReminderMessage(reminder, appOrigin, now))

    if (result.ok) {
      run.sent += 1
      await store.record(reminder).catch(() => {
        run.unrecorded += 1
      })
      continue
    }

    if (result.reason === 'blocked') {
      run.blocked += 1
      disconnected.add(reminder.user_id)
      await store.removeLink(reminder.user_id).catch(() => undefined)
      continue
    }

    if (result.reason === 'rate_limited') {
      run.failed += reminders.length - index
      break
    }

    run.failed += 1
  }

  return run
}
