import { assertEquals } from 'jsr:@std/assert@1'
import type { SendResult } from './telegram-api.ts'
import type { OutgoingMessage } from './telegram-messages.ts'
import { type DueNotification, buildNotificationsMessage, sendDueNotifications } from './telegram-notify.ts'

const APP = 'https://planify.example'

const news = (id: string, over: Partial<DueNotification> = {}): DueNotification => ({
  notification_id: id,
  user_id: 'u1',
  chat_id: 1,
  type: 'event_invited',
  title: `Event ${id}`,
  description: 'Room 4',
  author: 'Anna',
  event_id: `event-${id}`,
  start_at: '2026-12-23T09:00:00.000Z',
  previous_start_at: null,
  all_day: false,
  occurrence_count: null,
  time_zone: 'Europe/Warsaw',
  message_details: ['location', 'organizer'],
  account_name: 'Work',
  account_email: 'me@work.test',
  ...over,
})

const setup = (due: DueNotification[], answers: Record<number, SendResult | SendResult[]> = {}, recordFails = false) => {
  const log: string[] = []
  const sent: OutgoingMessage[] = []

  return {
    log,
    sent,
    run: () =>
      sendDueNotifications({
        appOrigin: APP,
        store: {
          due: () => Promise.resolve(due),
          record: (ids) => {
            log.push(`record:${ids.join(',')}`)
            return recordFails ? Promise.reject(new Error('db down')) : Promise.resolve()
          },
          removeLink: (userId) => {
            log.push(`unlink:${userId}`)
            return Promise.resolve()
          },
        },
        send: (chatId, message) => {
          log.push(`send:${chatId}`)
          sent.push(message)
          const planned = answers[chatId]
          return Promise.resolve((Array.isArray(planned) ? planned.shift() : planned) ?? { ok: true })
        },
      }),
  }
}

Deno.test('one change is a message of its own with the event behind the button', () => {
  assertEquals(buildNotificationsMessage([news('a')], APP), {
    text: ['✉️ <b>Event a</b> - Invitation', '', '⏰ Wed, 23 Dec, 10:00 (Europe/Warsaw)', '📍 Room 4', '👤 Anna'].join('\n'),
    buttons: [{ text: 'Open in Planify', url: `${APP}/app/calendar/?eventId=event-a&date=2026-12-23` }],
  })
})

Deno.test('each type has its own label', () => {
  const label = (type: string) => buildNotificationsMessage([news('a', { type })], APP).text.split('\n')[0]!.split(' - ')[1]

  assertEquals(['event_created', 'event_invited', 'event_cancelled', 'event_deleted'].map(label), [
    'New event',
    'Invitation',
    'Cancelled',
    'Deleted',
  ])
})

Deno.test('place and organizer follow the choice in Settings', () => {
  const text = buildNotificationsMessage([news('a', { message_details: [] })], APP).text

  assertEquals(text.includes('Room 4'), false)
  assertEquals(text.includes('Anna'), false)
})

Deno.test('an all-day event shows the day without a time', () => {
  const event = news('a', { all_day: true, start_at: '2026-12-23T00:00:00.000Z', time_zone: 'America/New_York' })

  assertEquals(buildNotificationsMessage([event], APP).text.split('\n')[2], '⏰ Wed, 23 Dec')
})

Deno.test('a series says how many events it has', () => {
  assertEquals(
    buildNotificationsMessage([news('a', { occurrence_count: 12 })], APP).text.split('\n')[2],
    '⏰ 12 events from Wed, 23 Dec, 10:00 (Europe/Warsaw)',
  )
})

Deno.test('a change starts with the account it came from, as chosen in Settings', () => {
  const linesWith = (message_details: string[]) => buildNotificationsMessage([news('a', { message_details })], APP).text.split('\n').slice(0, 2)

  assertEquals(linesWith(['account_name', 'account_email']), ['Work - me@work.test', '✉️ <b>Event a</b> - Invitation'])
  assertEquals(linesWith(['account_email']), ['me@work.test', '✉️ <b>Event a</b> - Invitation'])
  assertEquals(linesWith([]), ['✉️ <b>Event a</b> - Invitation', ''])
})

Deno.test('a list names the account under each change that has one', () => {
  const chosen = { message_details: ['account_name', 'account_email'] }
  const own = news('b', { ...chosen, type: 'event_created', account_name: null, account_email: null })
  const { text } = buildNotificationsMessage([news('a', chosen), own], APP)

  assertEquals(text.split('\n').slice(3, 7), [
    '      Invitation · Wed, 23 Dec, 10:00',
    '      Work - me@work.test',
    `📅 <a href="${APP}/app/calendar/?eventId=event-b&amp;date=2026-12-23">Event b</a>`,
    '      New event · Wed, 23 Dec, 10:00',
  ])
})

Deno.test('account news shows the address and opens the Notifications page', () => {
  const account = news('a', {
    type: 'account_connected',
    title: 'Google account connected',
    description: 'work@test.local',
    event_id: null,
    start_at: null,
    message_details: [],
  })

  assertEquals(buildNotificationsMessage([account], APP), {
    text: '🔗 <b>Google account connected</b>\n\nwork@test.local',
    buttons: [{ text: 'Open Notifications', url: `${APP}/app/notifications/` }],
  })
})

Deno.test('several changes come as one list, each with a link to its event', () => {
  const message = buildNotificationsMessage([news('a'), news('b', { type: 'event_deleted', event_id: null })], APP)

  assertEquals(message, {
    text: [
      '<b>2 updates in Planify</b>',
      '',
      `✉️ <a href="${APP}/app/calendar/?eventId=event-a&amp;date=2026-12-23">Event a</a>`,
      '      Invitation · Wed, 23 Dec, 10:00',
      '🗑 Event b',
      '      Deleted · Wed, 23 Dec, 10:00',
      '',
      'Times are in Europe/Warsaw.',
    ].join('\n'),
    buttons: [{ text: 'Open Notifications', url: `${APP}/app/notifications/` }],
  })
})

Deno.test('a very long list is cut and says how much is left', () => {
  const many = Array.from({ length: 100 }, (_, index) => news(String(index), { title: 'x'.repeat(300) }))
  const { text } = buildNotificationsMessage(many, APP)

  assertEquals(/…and \d+ more/.test(text), true)
  assertEquals(text.replace(/<[^>]+>/g, '').length < 4096, true)
  assertEquals(text.startsWith('<b>100 updates in Planify</b>'), true)
})

Deno.test('markup in a title, place or name is shown as text', () => {
  const { text } = buildNotificationsMessage([news('a', { title: '<b>x', description: '<i>', author: 'A&B' })], APP)

  assertEquals(text.includes('&lt;b&gt;x'), true)
  assertEquals(text.includes('&lt;i&gt;'), true)
  assertEquals(text.includes('A&amp;B'), true)
})

Deno.test('changes of one person go out as one message and are all recorded after it', async () => {
  const { run, log } = setup([news('a'), news('c', { user_id: 'u2', chat_id: 2 }), news('b')])

  assertEquals(await run(), { due: 3, sent: 2, blocked: 0, failed: 0, unrecorded: 0 })
  assertEquals(log, ['send:1', 'record:a,b', 'send:2', 'record:c'])
})

Deno.test('nothing due means nothing is sent', async () => {
  const { run, log } = setup([])

  assertEquals(await run(), { due: 0, sent: 0, blocked: 0, failed: 0, unrecorded: 0 })
  assertEquals(log, [])
})

Deno.test('a refused message is tried again as plain text, and a second refusal is not recorded', async () => {
  const refused: SendResult = { ok: false, reason: 'failed' }
  const second = setup([news('a')], { 1: [refused] })
  const never = setup([news('a')], { 1: refused })

  assertEquals((await second.run()).sent, 1)
  assertEquals(second.sent[1]!.buttons, undefined)
  assertEquals(second.sent[1]!.text.includes('<b>'), false)
  assertEquals((await never.run()).failed, 1)
  assertEquals(never.log, ['send:1', 'send:1'])
})

Deno.test('a chat that blocked the bot is disconnected, others still get their message', async () => {
  const { run, log } = setup([news('a'), news('b', { user_id: 'u2', chat_id: 2 })], { 1: { ok: false, reason: 'blocked' } })

  assertEquals(await run(), { due: 2, sent: 1, blocked: 1, failed: 0, unrecorded: 0 })
  assertEquals(log, ['send:1', 'unlink:u1', 'send:2', 'record:b'])
})

Deno.test('a rate limit ends the run and leaves the rest for the next one', async () => {
  const { run, log } = setup([news('a'), news('b', { user_id: 'u2', chat_id: 2 })], { 1: { ok: false, reason: 'rate_limited' } })

  assertEquals(await run(), { due: 2, sent: 0, blocked: 0, failed: 2, unrecorded: 0 })
  assertEquals(log, ['send:1'])
})

Deno.test('a sent message that could not be recorded is counted', async () => {
  const { run } = setup([news('a')], {}, true)

  assertEquals(await run(), { due: 1, sent: 1, blocked: 0, failed: 0, unrecorded: 1 })
})

Deno.test('a moved meeting shows the new and the old time', () => {
  const moved = news('a', { type: 'event_moved', previous_start_at: '2026-12-22T14:00:00.000Z' })

  assertEquals(
    buildNotificationsMessage([moved], APP).text,
    [
      '🔁 <b>Event a</b> - Moved',
      '',
      '⏰ Wed, 23 Dec, 10:00 (Europe/Warsaw)',
      '↩️ Before: Tue, 22 Dec, 15:00',
      '📍 Room 4',
      '👤 Anna',
    ].join('\n'),
  )
  assertEquals(buildNotificationsMessage([moved, news('b')], APP).text.includes('Moved · Wed, 23 Dec, 10:00 (was Tue, 22 Dec, 15:00)'), true)
})

Deno.test('a broken connection leads to the settings', () => {
  const broken = news('a', { type: 'account_reconnect', title: 'Connect your Google account again', description: 'me@work.test', event_id: null, start_at: null })
  const { text, buttons } = buildNotificationsMessage([broken], APP)

  assertEquals(text.includes('⚠️ <b>Connect your Google account again</b>'), true)
  assertEquals(buttons, [{ text: 'Open Settings', url: `${APP}/app/settings/` }])
})

Deno.test('news name a priority that stands out, alone and in a list', () => {
  assertEquals(buildNotificationsMessage([news('1', { priority: 'high' })], APP).text.includes('❗ High priority'), true)
  assertEquals(buildNotificationsMessage([news('1', { priority: 'normal' })], APP).text.includes('priority'), false)

  const list = buildNotificationsMessage([news('1', { priority: 'low' }), news('2')], APP).text
  assertEquals(list.split('🔽 Low priority').length, 2)
})

const conflict = (over: Partial<DueNotification> = {}) =>
  news('a', {
    type: 'event_conflict',
    title: 'Call and Review',
    description: 'You said yes to both. Keep "Call", it has the higher priority.\nCall: high priority, you said yes\nReview <2>: normal priority, you said yes',
    author: null,
    event_link: 'https://www.google.com/calendar/event?eid=abc',
    ...over,
  })

Deno.test('a conflict says what to do, names both events and leads to Planify and Google', () => {
  const { text, buttons } = buildNotificationsMessage([conflict()], APP)

  assertEquals(
    text,
    [
      '⚡ <b>Call and Review</b> - At the same time',
      '',
      '⏰ Wed, 23 Dec, 10:00 (Europe/Warsaw)',
      'You said yes to both. Keep "Call", it has the higher priority.',
      '• Call: high priority, you said yes',
      '• Review &lt;2&gt;: normal priority, you said yes',
    ].join('\n'),
  )
  assertEquals(buttons, [
    { text: 'Open in Planify', url: `${APP}/app/calendar/?eventId=event-a&date=2026-12-23` },
    { text: 'Open in Google', url: 'https://www.google.com/calendar/event?eid=abc&authuser=me%40work.test' },
  ])
})

Deno.test('a conflict with an own event has no Google button, and in a list it stays short', () => {
  assertEquals(buildNotificationsMessage([conflict({ event_link: null, account_email: null })], APP).buttons?.length, 1)
  assertEquals(buildNotificationsMessage([conflict({ event_link: 'javascript:alert(1)' })], APP).buttons?.length, 1)

  const list = buildNotificationsMessage([conflict(), news('b')], APP).text
  assertEquals(list.includes('At the same time · Wed, 23 Dec, 10:00'), true)
  assertEquals(list.includes('You said yes to both.'), false)
})

Deno.test('news about an event says what it overlaps, alone and in a list', () => {
  const moved = news('a', { type: 'event_moved', conflict: 'Overlaps "Call" (you said yes), which has the higher priority.\nOverlaps "A <b>" (own event). Both have the same priority.', event_link: 'https://www.google.com/calendar/event?eid=abc' })
  const { text, buttons } = buildNotificationsMessage([moved], APP)

  assertEquals(text.includes('⚡ Overlaps "Call" (you said yes), which has the higher priority.\n⚡ Overlaps "A &lt;b&gt;" (own event).'), true)
  assertEquals(buttons?.map((button) => button.text), ['Open in Planify', 'Open in Google'])
  assertEquals(buildNotificationsMessage([moved, news('b')], APP).text.split('⚡').length, 3)
})
