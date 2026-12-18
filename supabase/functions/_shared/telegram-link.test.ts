import { assert, assertEquals, assertNotEquals } from 'jsr:@std/assert@1'
import {
  DEFAULT_LEAD_MINUTES,
  LEAD_MINUTES_OPTIONS,
  buildDeepLink,
  createLinkToken,
  hashLinkToken,
  isLeadMinutes,
  isLinkToken,
  linkTokenExpiry,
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

Deno.test('isLeadMinutes accepts only the offered choices', () => {
  for (const option of LEAD_MINUTES_OPTIONS) assertEquals(isLeadMinutes(option), true)

  assertEquals(isLeadMinutes(DEFAULT_LEAD_MINUTES), true)
  assertEquals(isLeadMinutes(7), false)
  assertEquals(isLeadMinutes('15'), false)
  assertEquals(isLeadMinutes(129600), false)
  assertEquals(isLeadMinutes(null), false)
})

Deno.test('safeEqual compares whole strings', () => {
  assertEquals(safeEqual('secret-value', 'secret-value'), true)
  assertEquals(safeEqual('secret-value', 'secret-valuf'), false)
  assertEquals(safeEqual('secret-value', 'secret'), false)
  assertEquals(safeEqual('', ''), false)
})
