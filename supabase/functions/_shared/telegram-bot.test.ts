import { assertEquals } from 'jsr:@std/assert@1'
import type { AgendaEvent, OutgoingMessage } from './telegram-messages.ts'
import { createLinkToken, hashLinkToken } from './telegram-link.ts'
import { type BotStore, type ChatLink, handleUpdate } from './telegram-bot.ts'

const NOW = new Date('2026-12-18T09:00:00.000Z')
const APP = 'https://planify.example'
const CHAT = 777

const LINK: ChatLink = { userId: 'user-1', leadMinutes: [60, 15], timeZone: 'Europe/Kyiv', messageDetails: ['location', 'notes'], notificationTypes: ['event_invited', 'event_cancelled'] }

const NO_DETAILS = { location: null, meeting_url: null, organizer: null, notes: [] }

const EVENTS: AgendaEvent[] = [
  { id: 'a', title: 'Standup', start_at: '2026-12-18T08:00:00.000Z', end_at: '2026-12-18T08:15:00.000Z', all_day: false, ...NO_DETAILS },
  { id: 'b', title: 'Tomorrow sync', start_at: '2026-12-19T08:00:00.000Z', end_at: '2026-12-19T08:30:00.000Z', all_day: false, ...NO_DETAILS, location: 'Room 4', organizer: 'Anna' },
]

const message = (text: string, chat: Record<string, unknown> = { id: CHAT, type: 'private' }) => ({
  update_id: 1,
  message: { message_id: 1, chat, from: { id: CHAT, username: 'ivan' }, text },
})

const setup = (options: { link?: ChatLink | null; claim?: Pick<ChatLink, 'leadMinutes'> | null; failing?: boolean } = {}) => {
  const replies: OutgoingMessage[] = []
  const log: string[] = []

  const store: BotStore = {
    findLink: (chatId) => {
      log.push(`find:${chatId}`)
      return options.failing ? Promise.reject(new Error('db down')) : Promise.resolve(options.link ?? null)
    },
    claimLink: (tokenHash, chatId, username) => {
      log.push(`claim:${tokenHash}:${chatId}:${username}`)
      return Promise.resolve(options.claim ?? null)
    },
    removeLink: (userId) => {
      log.push(`unlink:${userId}`)
      return Promise.resolve()
    },
    listEvents: (userId, from, to) => {
      log.push(`events:${userId}:${from.toISOString()}:${to.toISOString()}`)
      return Promise.resolve(EVENTS)
    },
  }

  return {
    replies,
    log,
    run: (update: unknown) =>
      handleUpdate(update, {
        store,
        appOrigin: APP,
        now: NOW,
        reply: (chatId, reply) => {
          log.push(`reply:${chatId}`)
          replies.push(reply)
          return Promise.resolve()
        },
      }),
  }
}

Deno.test('/start with a valid token connects the chat', async () => {
  const token = createLinkToken()
  const { run, replies, log } = setup({ claim: LINK })

  assertEquals(await run(message(`/start ${token}`)), 'handled')
  assertEquals(log[0], `claim:${await hashLinkToken(token)}:${CHAT}:ivan`)
  assertEquals(replies[0]!.text.startsWith('✅ This chat is now connected'), true)
})

Deno.test('/start with an expired or unknown token explains what to do', async () => {
  const { run, replies } = setup({ claim: null })

  await run(message(`/start ${createLinkToken()}`))
  assertEquals(replies[0]!.text.startsWith('This link has expired or was already used.'), true)
})

Deno.test('/start with a malformed token never reaches the database', async () => {
  const { run, replies, log } = setup()

  await run(message('/start not-a-token'))
  assertEquals(log.filter((entry) => entry.startsWith('claim')), [])
  assertEquals(replies[0]!.text.startsWith('This link has expired or was already used.'), true)
})

Deno.test('/start without a token greets a connected chat and guides an unconnected one', async () => {
  const connected = setup({ link: LINK })
  await connected.run(message('/start'))
  assertEquals(connected.replies[0]!.text.startsWith('I remind you'), true)

  const fresh = setup({ link: null })
  await fresh.run(message('/start'))
  assertEquals(fresh.replies[0]!.text.startsWith('This chat is not connected'), true)
})

Deno.test('/today and /tomorrow list the day in the saved zone', async () => {
  const today = setup({ link: LINK })
  await today.run(message('/today'))
  assertEquals(today.replies[0]!.text.split('\n').slice(0, 3), [
    '<b>Today, Fri, 18 Dec</b>',
    '',
    '<s>10:00–10:15 — <a href="https://planify.example/app/calendar/?eventId=a&amp;date=2026-12-18">Standup</a></s>',
  ])
  assertEquals(today.log.includes('events:user-1:2026-12-17T00:00:00.000Z:2026-12-20T00:00:00.000Z'), true)

  const tomorrow = setup({ link: LINK })
  await tomorrow.run(message('/tomorrow'))
  assertEquals(tomorrow.replies[0]!.text.split('\n').slice(0, 4), [
    '<b>Tomorrow, Sat, 19 Dec</b>',
    '',
    '10:00–10:30 — <a href="https://planify.example/app/calendar/?eventId=b&amp;date=2026-12-19">Tomorrow sync</a>',
    '      📍 Room 4',
  ])
})

Deno.test('commands that need an account ask an unconnected chat to connect', async () => {
  for (const command of ['/today', '/tomorrow', '/settings', '/stop', 'hello there']) {
    const { run, replies, log } = setup({ link: null })
    await run(message(command))

    assertEquals(replies[0]!.text.startsWith('This chat is not connected'), true, command)
    assertEquals(log.some((entry) => entry.startsWith('events') || entry.startsWith('unlink')), false, command)
  }
})

Deno.test('/settings shows the lead time and zone', async () => {
  const { run, replies } = setup({ link: LINK })
  await run(message('/settings'))
  assertEquals(replies[0]!.text.split('\n').slice(0, 4), [
    'Reminders: 1 hour and 15 minutes before an event',
    'Messages show: location and notes',
    'News about: invitations and cancelled events',
    'Time zone: Europe/Kyiv',
  ])
})

Deno.test('/stop disconnects the chat', async () => {
  const { run, replies, log } = setup({ link: LINK })
  await run(message('/stop'))

  assertEquals(log.includes('unlink:user-1'), true)
  assertEquals(replies[0]!.text.startsWith('Disconnected.'), true)
})

Deno.test('/help works without an account', async () => {
  const { run, replies, log } = setup({ link: null })
  await run(message('/help'))

  assertEquals(replies[0]!.text.startsWith('I remind you'), true)
  assertEquals(log.filter((entry) => entry.startsWith('find')), [])
})

Deno.test('plain text and unknown commands get the command list', async () => {
  for (const text of ['meeting with Ivan tomorrow at 15', '/dance']) {
    const { run, replies } = setup({ link: LINK })
    await run(message(text))
    assertEquals(replies[0]!.text.startsWith('I only understand commands for now.'), true, text)
  }
})

Deno.test('group chats and updates without text are ignored', async () => {
  const group = setup({ claim: LINK })
  assertEquals(await group.run(message(`/start ${createLinkToken()}`, { id: -100, type: 'group' })), 'ignored')
  assertEquals(group.log, [])

  const other = setup()
  assertEquals(await other.run({ update_id: 2, edited_message: {} }), 'ignored')
  assertEquals(await other.run({ update_id: 3, message: { chat: { id: CHAT, type: 'private' }, photo: [] } }), 'ignored')
  assertEquals(await other.run(null), 'ignored')
  assertEquals(await other.run('nonsense'), 'ignored')
  assertEquals(other.log, [])
})

Deno.test('a database failure is answered with an apology instead of silence', async () => {
  const { run, replies } = setup({ failing: true })

  assertEquals(await run(message('/today')), 'failed')
  assertEquals(replies[0]!.text.startsWith('Something went wrong'), true)
})
