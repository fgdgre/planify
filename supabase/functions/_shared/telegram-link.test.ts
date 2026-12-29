import { assert, assertEquals, assertNotEquals } from 'jsr:@std/assert@1'
import {
  DEFAULT_LEAD_MINUTES,
  DEFAULT_NOTIFICATION_TYPES,
  LEAD_MINUTES_OPTIONS,
  MAX_REMINDERS,
  buildDeepLink,
  createLinkToken,
  hashLinkToken,
  isLinkToken,
  linkTokenExpiry,
  normalizeLeadMinutes,
  normalizeMessageDetails,
  normalizeNotificationTypes,
  safeEqual,
} from './telegram-link.ts'

Deno.test('createLinkToken gives a different token each time, in the characters Telegram allows', () => {
  const first = createLinkToken()
  const second = createLinkToken()

  assertNotEquals(first, second)
  assert(/^[A-Za-z0-9_-]{43}$/.test(first))
  assert(isLinkToken(first))
})

Deno.test('isLinkToken rejects anything that is not a full token', () => {
  assertEquals(isLinkToken(''), false)
  assertEquals(isLinkToken('short'), false)
  assertEquals(isLinkToken(`${createLinkToken()}x`), false)
  assertEquals(isLinkToken(`${createLinkToken().slice(0, 42)}!`), false)
  assertEquals(isLinkToken(null), false)
  assertEquals(isLinkToken(42), false)
})

Deno.test('hashLinkToken is stable and does not contain the token', async () => {
  const token = createLinkToken()
  const hash = await hashLinkToken(token)

  assertEquals(hash, await hashLinkToken(token))
  assert(/^[0-9a-f]{64}$/.test(hash))
  assertEquals(hash.includes(token), false)
  assertEquals(
    await hashLinkToken('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  )
})

Deno.test('linkTokenExpiry is fifteen minutes after now', () => {
  assertEquals(linkTokenExpiry(new Date('2026-12-18T10:00:00.000Z')).toISOString(), '2026-12-18T10:15:00.000Z')
})

Deno.test('buildDeepLink opens the bot with the token as the start parameter', () => {
  assertEquals(buildDeepLink('PlanifyBot', 'tok_en-1'), 'https://t.me/PlanifyBot?start=tok_en-1')
})

Deno.test('normalizeLeadMinutes keeps one to three offered choices, farthest first', () => {
  assertEquals(MAX_REMINDERS, 3)
  assertEquals(normalizeLeadMinutes(DEFAULT_LEAD_MINUTES), [15])
  assertEquals(normalizeLeadMinutes([10, 60]), [60, 10])
  assertEquals(normalizeLeadMinutes([1, 10]), [10, 1])
  assertEquals(normalizeLeadMinutes([5, 30, 15]), [30, 15, 5])
  assertEquals(normalizeLeadMinutes([...LEAD_MINUTES_OPTIONS].slice(0, MAX_REMINDERS)), [10, 5, 1])
})

Deno.test('normalizeLeadMinutes drops repeats before counting', () => {
  assertEquals(normalizeLeadMinutes([10, 10, 60, 10]), [60, 10])
})

Deno.test('normalizeLeadMinutes refuses anything else', () => {
  for (const bad of [[], [5, 10, 15, 30], [7], ['15'], [15, null], [15, 129600], 15, '15', null, undefined, { 0: 15 }]) {
    assertEquals(normalizeLeadMinutes(bad), null, JSON.stringify(bad))
  }
})

Deno.test('normalizeMessageDetails keeps the offered details in one order, and none is a valid choice', () => {
  assertEquals(normalizeMessageDetails(['notes', 'location', 'notes']), ['location', 'notes'])
  assertEquals(normalizeMessageDetails(['notes', 'organizer', 'account_email', 'meeting', 'location', 'account_name']), [
    'account_name',
    'account_email',
    'location',
    'meeting',
    'organizer',
    'notes',
  ])
  assertEquals(normalizeMessageDetails([]), [])
})

Deno.test('normalizeMessageDetails refuses anything else', () => {
  for (const bad of [['password'], ['notes', 1], [null], 'notes', null, undefined, { 0: 'notes' }]) {
    assertEquals(normalizeMessageDetails(bad), null, JSON.stringify(bad))
  }
})

Deno.test('safeEqual compares whole strings', () => {
  assertEquals(safeEqual('secret-value', 'secret-value'), true)
  assertEquals(safeEqual('secret-value', 'secret-valuf'), false)
  assertEquals(safeEqual('secret-value', 'secret'), false)
  assertEquals(safeEqual('', ''), false)
})

Deno.test('normalizeNotificationTypes keeps the offered types in one order, and none is a valid choice', () => {
  assertEquals(normalizeNotificationTypes(['event_cancelled', 'event_created', 'event_cancelled']), ['event_created', 'event_cancelled'])
  assertEquals(normalizeNotificationTypes([]), [])
})

Deno.test('normalizeNotificationTypes refuses anything else', () => {
  for (const bad of [null, undefined, 'event_created', {}, ['event_reminder'], ['event_created', 1], [null]]) {
    assertEquals(normalizeNotificationTypes(bad), null, JSON.stringify(bad))
  }
})

Deno.test('conflicts can be chosen and are on from the start', () => {
  assertEquals(normalizeNotificationTypes(['event_conflict']), ['event_conflict'])
  assertEquals(DEFAULT_NOTIFICATION_TYPES.includes('event_conflict'), true)
})
