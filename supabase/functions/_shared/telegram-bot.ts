import { hashLinkToken, isLinkToken } from './telegram-link.ts'
import {
  type AgendaEvent,
  type OutgoingMessage,
  buildAgendaMessage,
  connectedMessage,
  expiredLinkMessage,
  failureMessage,
  helpMessage,
  notConnectedMessage,
  parseCommand,
  settingsMessage,
  stoppedMessage,
  unknownTextMessage,
} from './telegram-messages.ts'
import { localDate, resolveTimeZone, shiftDate } from './telegram-time.ts'

export type ChatLink = { userId: string; leadMinutes: number[]; messageDetails: string[]; timeZone: string | null }

export interface BotStore {
  findLink(chatId: number): Promise<ChatLink | null>
  claimLink(tokenHash: string, chatId: number, username: string | null): Promise<Pick<ChatLink, 'leadMinutes'> | null>
  removeLink(userId: string): Promise<void>
  listEvents(userId: string, from: Date, to: Date): Promise<AgendaEvent[]>
}

export type BotContext = {
  store: BotStore
  reply(chatId: number, message: OutgoingMessage): Promise<void>
  appOrigin: string
  now: Date
}

export type UpdateOutcome = 'ignored' | 'handled' | 'failed'

type IncomingText = { chatId: number; text: string; username: string | null }

const MAX_TEXT_LENGTH = 4096

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

const readPrivateText = (update: unknown): IncomingText | null => {
  if (!isRecord(update) || !isRecord(update.message)) return null

  const { chat, text, from } = update.message
  if (!isRecord(chat) || chat.type !== 'private' || !Number.isSafeInteger(chat.id)) return null
  if (typeof text !== 'string' || !text.trim() || text.length > MAX_TEXT_LENGTH) return null

  return {
    chatId: chat.id as number,
    text,
    username: isRecord(from) && typeof from.username === 'string' ? from.username : null,
  }
}

const connect = async (incoming: IncomingText, token: string, { store, appOrigin }: BotContext) => {
  if (!isLinkToken(token)) return expiredLinkMessage(appOrigin)

  const link = await store.claimLink(await hashLinkToken(token), incoming.chatId, incoming.username)

  return link ? connectedMessage(link.leadMinutes) : expiredLinkMessage(appOrigin)
}

const agenda = async (dayName: 'Today' | 'Tomorrow', daysAhead: number, link: ChatLink, { store, appOrigin, now }: BotContext) => {
  const timeZone = resolveTimeZone(link.timeZone)
  const date = shiftDate(localDate(now, timeZone), daysAhead)
  const from = new Date(`${shiftDate(date, -1)}T00:00:00.000Z`)
  const to = new Date(`${shiftDate(date, 2)}T00:00:00.000Z`)

  const events = await store.listEvents(link.userId, from, to)

  return buildAgendaMessage(dayName, date, events, timeZone, appOrigin, now, link.messageDetails)
}

const answer = async (incoming: IncomingText, context: BotContext): Promise<OutgoingMessage> => {
  const command = parseCommand(incoming.text)

  if (command?.name === 'help') return helpMessage()
  if (command?.name === 'start' && command.argument) return connect(incoming, command.argument, context)

  const link = await context.store.findLink(incoming.chatId)
  if (!link) return notConnectedMessage(context.appOrigin)

  switch (command?.name) {
    case 'start':
      return helpMessage()
    case 'today':
      return agenda('Today', 0, link, context)
    case 'tomorrow':
      return agenda('Tomorrow', 1, link, context)
    case 'settings':
      return settingsMessage(link.leadMinutes, link.messageDetails, link.timeZone, context.appOrigin)
    case 'stop':
      await context.store.removeLink(link.userId)
      return stoppedMessage()
    default:
      return unknownTextMessage()
  }
}

export async function handleUpdate(update: unknown, context: BotContext): Promise<UpdateOutcome> {
  const incoming = readPrivateText(update)
  if (!incoming) return 'ignored'

  try {
    await context.reply(incoming.chatId, await answer(incoming, context))
    return 'handled'
  } catch {
    await context.reply(incoming.chatId, failureMessage()).catch(() => undefined)
    return 'failed'
  }
}
