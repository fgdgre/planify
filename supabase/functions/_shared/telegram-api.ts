import type { OutgoingMessage } from './telegram-messages.ts'

export type SendResult = { ok: true } | { ok: false; reason: 'blocked' | 'rate_limited' | 'failed' }

type TelegramAnswer<T> = { ok: true; result: T } | { ok: false; status: number; description: string }

const API_ROOT = 'https://api.telegram.org'
const REQUEST_TIMEOUT_MS = 10_000

async function callTelegram<T>(
  token: string,
  method: string,
  payload: Record<string, unknown>,
  fetchImpl: typeof fetch,
): Promise<TelegramAnswer<T>> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response = await fetchImpl(`${API_ROOT}/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    const body = await response.json()

    if (body?.ok === true) return { ok: true, result: body.result as T }

    return { ok: false, status: response.status, description: typeof body?.description === 'string' ? body.description : '' }
  } catch {
    return { ok: false, status: 0, description: '' }
  } finally {
    clearTimeout(timer)
  }
}

const failureReason = (status: number, description: string) => {
  if (status === 403 || (status === 400 && /chat not found/i.test(description))) return 'blocked' as const
  if (status === 429) return 'rate_limited' as const
  return 'failed' as const
}

export async function sendMessage(
  token: string,
  chatId: number,
  message: OutgoingMessage,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult> {
  const answer = await callTelegram(
    token,
    'sendMessage',
    {
      chat_id: chatId,
      text: message.text,
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      ...(message.buttons?.length ? { reply_markup: { inline_keyboard: [message.buttons] } } : {}),
    },
    fetchImpl,
  )

  return answer.ok ? { ok: true } : { ok: false, reason: failureReason(answer.status, answer.description) }
}

export async function getBotUsername(token: string, fetchImpl: typeof fetch = fetch): Promise<string | null> {
  const answer = await callTelegram<{ username?: unknown }>(token, 'getMe', {}, fetchImpl)

  return answer.ok && typeof answer.result?.username === 'string' ? answer.result.username : null
}
