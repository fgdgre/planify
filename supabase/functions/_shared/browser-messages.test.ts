import { assertEquals } from 'jsr:@std/assert@1'
import { type BrowserNews, type BrowserReminder, newsMessage, reminderMessage } from './browser-messages.ts'

const APP = 'https://planify.example'

const reminder = (change: Partial<BrowserReminder> = {}): BrowserReminder => ({
  event_id: 'e1',
  lead_minutes: 15,
  title: 'Team sync',
  start_at: '2026-12-18T12:00:00.000Z',
  meeting_url: 'https://meet.google.com/abc',
  location: 'Room 4',
  time_zone: 'Europe/Kyiv',
  clock: null,
  account_name: 'Work',
  message_details: ['account_name', 'location', 'meeting'],
  ...change,
})

const news = (change: Partial<BrowserNews> = {}): BrowserNews => ({
  notification_id: 'n1',
  type: 'event_invited',
  title: 'Planning',
  description: null,
  event_id: 'e2',
  start_at: '2026-12-18T12:00:00.000Z',
  all_day: false,
  occurrence_count: null,
  time_zone: 'Europe/Kyiv',
  clock: null,
  ...change,
})

Deno.test('a reminder says when, where and for which account, and opens the event', () => {
  assertEquals(reminderMessage(reminder(), APP), {
    title: 'Team sync',
    body: 'Starts at 14:00\nRoom 4\nWork',
    url: `${APP}/app/calendar/?eventId=e1&date=2026-12-18`,
    joinUrl: 'https://meet.google.com/abc',
    tag: 'event-e1',
  })
})

Deno.test('a reminder leaves out what the person does not want on the screen', () => {
  const message = reminderMessage(reminder({ message_details: [] }), APP)

  assertEquals(message.body, 'Starts at 14:00')
  assertEquals(message.joinUrl, undefined)
})

Deno.test('a reminder follows the AM/PM setting and survives an event without a title', () => {
  const message = reminderMessage(reminder({ clock: '12h', title: '  ', location: null }), APP)

  assertEquals(message.title, 'Untitled event')
  assertEquals(message.body, 'Starts at 2:00 PM\nWork')
})

Deno.test('a meeting link that is not https never becomes a button', () => {
  for (const meeting_url of ['javascript:alert(1)', 'http://meet.example', `https://meet.example/${'a'.repeat(1000)}`]) {
    assertEquals(reminderMessage(reminder({ meeting_url }), APP).joinUrl, undefined)
  }
})

Deno.test('one piece of news names the change and opens the event', () => {
  assertEquals(newsMessage([news()], APP), {
    title: 'Invitation: Planning',
    body: 'Fri, 18 Dec, 14:00',
    url: `${APP}/app/calendar/?eventId=e2&date=2026-12-18`,
    tag: 'news-n1',
  })
  assertEquals(newsMessage([news({ all_day: true, start_at: '2026-12-18T00:00:00.000Z' })], APP).body, 'Fri, 18 Dec')
  assertEquals(newsMessage([news({ occurrence_count: 12 })], APP).body, '12 events from Fri, 18 Dec, 14:00')
})

Deno.test('a broken connection opens Settings, other news without an event open Notifications', () => {
  const lost = news({ type: 'account_reconnect', title: 'Connect your Google account again', description: 'me@example.com', event_id: null, start_at: null })

  assertEquals(newsMessage([lost], APP), {
    title: 'Connect your Google account again',
    body: 'me@example.com',
    url: `${APP}/app/settings/`,
    tag: 'news-n1',
  })
  assertEquals(newsMessage([news({ event_id: null })], APP).url, `${APP}/app/notifications/`)
})

Deno.test('several changes become one notification with the first three', () => {
  const items = ['A', 'B', 'C', 'D', 'E'].map((title, index) => news({ title, notification_id: `n${index}` }))

  assertEquals(newsMessage(items, APP), {
    title: '5 updates in Planify',
    body: 'Invitation: A\nInvitation: B\nInvitation: C\nand 2 more',
    url: `${APP}/app/notifications/`,
    tag: 'news-n0',
  })
})

Deno.test('the longest texts stay far below the 4 KB a push may have', () => {
  const long = 'Ж'.repeat(5000)
  const size = (message: unknown) => new TextEncoder().encode(JSON.stringify(message)).length

  assertEquals(size(reminderMessage(reminder({ title: long, location: long, account_name: long }), APP)) < 3000, true)
  assertEquals(size(newsMessage([news({ title: long, description: long }), news({ title: long }), news({ title: long })], APP)) < 3000, true)
})

Deno.test('a priority that stands out is named', () => {
  assertEquals(reminderMessage(reminder({ priority: 'high' }), APP).body, 'High priority\nStarts at 14:00\nRoom 4\nWork')
  assertEquals(reminderMessage(reminder({ priority: 'normal' }), APP).body, 'Starts at 14:00\nRoom 4\nWork')
  assertEquals(newsMessage([news({ priority: 'low' })], APP).body.startsWith('Low priority\n'), true)
})

Deno.test('a conflict says what to do under both names', () => {
  const message = newsMessage([news({ type: 'event_conflict', title: 'Call and Review', description: 'You said yes to both.\nCall: high priority, you said yes\nReview: normal priority, you said yes' })], APP)

  assertEquals(message.title, 'At the same time: Call and Review')
  assertEquals(message.body, 'Fri, 18 Dec, 14:00\nYou said yes to both.\nCall: high priority, you said yes\nReview: normal priority, you said yes')
  assertEquals(message.url, `${APP}/app/calendar/?eventId=e2&date=2026-12-18`)
})

Deno.test('news about an event says what it overlaps', () => {
  const conflict = 'Overlaps "Call" (you said yes), which has the higher priority.'
  assertEquals(newsMessage([news({ conflict })], APP).body, `Fri, 18 Dec, 14:00\n${conflict}`)
  assertEquals(newsMessage([news({ conflict }), news({ title: 'Other' })], APP).body, 'Invitation: Planning (overlaps another event)\nInvitation: Other')
})
