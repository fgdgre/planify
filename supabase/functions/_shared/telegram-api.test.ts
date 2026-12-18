import { assertEquals } from 'jsr:@std/assert@1'
import { getBotUsername, sendMessage } from './telegram-api.ts'

const TOKEN = '123:test-token'

type Call = { url: string; body: Record<string, unknown> }

const fakeFetch = (status: number, payload: unknown, calls: Call[] = []) =>
  ((input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), body: JSON.parse(String(init?.body ?? '{}')) })
    return Promise.resolve(new Response(JSON.stringify(payload), { status }))
  }) as typeof fetch

Deno.test('sendMessage posts HTML text with link previews off', async () => {
  const calls: Call[] = []
  const result = await sendMessage(TOKEN, 42, { text: '<b>Hi</b>' }, fakeFetch(200, { ok: true, result: {} }, calls))

  assertEquals(result, { ok: true })
  assertEquals(calls[0]!.url, 'https://api.telegram.org/bot123:test-token/sendMessage')
  assertEquals(calls[0]!.body, {
    chat_id: 42,
    text: '<b>Hi</b>',
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
  })
})

Deno.test('sendMessage puts the buttons in one row', async () => {
  const calls: Call[] = []
  await sendMessage(
    TOKEN,
    42,
    { text: 'x', buttons: [{ text: 'Join', url: 'https://a.example' }, { text: 'Open', url: 'https://b.example' }] },
    fakeFetch(200, { ok: true, result: {} }, calls),
  )

  assertEquals(calls[0]!.body.reply_markup, {
    inline_keyboard: [[{ text: 'Join', url: 'https://a.example' }, { text: 'Open', url: 'https://b.example' }]],
  })
})

Deno.test('sendMessage reports a chat that blocked the bot', async () => {
  const blocked = await sendMessage(TOKEN, 42, { text: 'x' }, fakeFetch(403, { ok: false, error_code: 403, description: 'Forbidden: bot was blocked by the user' }))
  assertEquals(blocked, { ok: false, reason: 'blocked' })

  const missing = await sendMessage(TOKEN, 42, { text: 'x' }, fakeFetch(400, { ok: false, error_code: 400, description: 'Bad Request: chat not found' }))
  assertEquals(missing, { ok: false, reason: 'blocked' })
})

Deno.test('sendMessage reports a rate limit and other failures apart', async () => {
  const limited = await sendMessage(TOKEN, 42, { text: 'x' }, fakeFetch(429, { ok: false, error_code: 429, description: 'Too Many Requests', parameters: { retry_after: 7 } }))
  assertEquals(limited, { ok: false, reason: 'rate_limited' })

  const broken = await sendMessage(TOKEN, 42, { text: 'x' }, fakeFetch(400, { ok: false, error_code: 400, description: 'Bad Request: can\'t parse entities' }))
  assertEquals(broken, { ok: false, reason: 'failed' })
})

Deno.test('sendMessage reports a network error as a failure and never throws', async () => {
  const offline = (() => Promise.reject(new TypeError('network down'))) as typeof fetch
  assertEquals(await sendMessage(TOKEN, 42, { text: 'x' }, offline), { ok: false, reason: 'failed' })

  const notJson = (() => Promise.resolve(new Response('<html>502</html>', { status: 502 }))) as typeof fetch
  assertEquals(await sendMessage(TOKEN, 42, { text: 'x' }, notJson), { ok: false, reason: 'failed' })
})

Deno.test('getBotUsername reads the name from getMe', async () => {
  const calls: Call[] = []
  const username = await getBotUsername(TOKEN, fakeFetch(200, { ok: true, result: { id: 1, username: 'PlanifyBot' } }, calls))

  assertEquals(username, 'PlanifyBot')
  assertEquals(calls[0]!.url, 'https://api.telegram.org/bot123:test-token/getMe')
})

Deno.test('getBotUsername returns null when Telegram refuses the token', async () => {
  assertEquals(await getBotUsername(TOKEN, fakeFetch(401, { ok: false, error_code: 401, description: 'Unauthorized' })), null)
})
