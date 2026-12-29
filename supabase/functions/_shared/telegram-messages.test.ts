import { assertEquals } from 'jsr:@std/assert@1'
import {
  type AgendaEvent,
  buildAgendaMessage,
  buildReminderMessage,
  connectedMessage,
  escapeHtml,
  eventsOnDay,
  expiredLinkMessage,
  isHttpsUrl,
  minutesUntil,
  parseCommand,
  settingsMessage,
} from './telegram-messages.ts'

const APP = 'https://planify.example'
const NOW = new Date('2026-12-18T11:48:10.000Z')

const reminder = (overrides: Record<string, unknown> = {}) => ({
  event_id: '11111111-1111-4111-8111-111111111111',
  title: 'Design review',
  start_at: '2026-12-18T12:00:00.000Z',
  end_at: '2026-12-18T12:30:00.000Z',
  meeting_url: 'https://meet.google.com/abc-defg-hij',
  location: null,
  time_zone: 'Europe/Kyiv',
  note_title: null,
  note_content: null,
  organizer: 'Anna <Karpenko>',
  account_name: 'Work <main>',
  account_email: 'me@work.test',
  message_details: ['location', 'meeting', 'notes'],
  ...overrides,
})

Deno.test('escapeHtml neutralises the characters Telegram reads as markup', () => {
  assertEquals(escapeHtml('<b>Q&A</b>'), '&lt;b&gt;Q&amp;A&lt;/b&gt;')
})

Deno.test('isHttpsUrl accepts only https links', () => {
  assertEquals(isHttpsUrl('https://meet.google.com/abc'), true)
  assertEquals(isHttpsUrl('http://meet.google.com/abc'), false)
  assertEquals(isHttpsUrl('javascript:alert(1)'), false)
  assertEquals(isHttpsUrl('meet.google.com/abc'), false)
  assertEquals(isHttpsUrl(null), false)
})

Deno.test('parseCommand reads the command and its argument', () => {
  assertEquals(parseCommand('/start abc_DEF-123'), { name: 'start', argument: 'abc_DEF-123' })
  assertEquals(parseCommand('/today'), { name: 'today', argument: '' })
  assertEquals(parseCommand('  /Tomorrow@PlanifyBot  '), { name: 'tomorrow', argument: '' })
  assertEquals(parseCommand('/start@PlanifyBot  token '), { name: 'start', argument: 'token' })
})

Deno.test('parseCommand returns null for plain text', () => {
  assertEquals(parseCommand('meeting with Ivan tomorrow at 15'), null)
  assertEquals(parseCommand(''), null)
  assertEquals(parseCommand('/'), null)
})

Deno.test('minutesUntil rounds up and never goes below zero', () => {
  assertEquals(minutesUntil('2026-12-18T12:00:00.000Z', NOW), 12)
  assertEquals(minutesUntil('2026-12-18T11:48:10.000Z', NOW), 0)
  assertEquals(minutesUntil('2026-12-18T11:00:00.000Z', NOW), 0)
})

Deno.test('a reminder shows the title, time left and the hours in the user zone', () => {
  const message = buildReminderMessage(reminder(), APP, NOW)

  assertEquals(message.text, '<b>Design review</b> - Starts in 12 min\n\n⏰ 14:00–14:30 (Europe/Kyiv)')
  assertEquals(message.buttons, [
    { text: 'Join meeting', url: 'https://meet.google.com/abc-defg-hij' },
    {
      text: 'Open in Planify',
      url: 'https://planify.example/app/calendar/?eventId=11111111-1111-4111-8111-111111111111&date=2026-12-18',
    },
  ])
})

Deno.test('a reminder escapes the title and falls back to UTC and a default title', () => {
  const message = buildReminderMessage(reminder({ title: '<i>1:1</i> & sync', time_zone: 'Mars/Olympus' }), APP, NOW)
  assertEquals(message.text, '<b>&lt;i&gt;1:1&lt;/i&gt; &amp; sync</b> - Starts in 12 min\n\n⏰ 12:00–12:30 (UTC)')

  const untitled = buildReminderMessage(reminder({ title: null }), APP, NOW)
  assertEquals(untitled.text.startsWith('<b>Untitled event</b> - '), true)
})

Deno.test('a reminder says "Starts now" at zero minutes', () => {
  const message = buildReminderMessage(reminder(), APP, new Date('2026-12-18T12:00:00.000Z'))
  assertEquals(message.text.split('\n')[0], '<b>Design review</b> - Starts now')
})

Deno.test('a reminder adds the place and the first linked note, cut to a short preview', () => {
  const message = buildReminderMessage(
    reminder({ location: 'Room <4>', note_title: 'Agenda', note_content: `<p><strong>${'a'.repeat(700)}</strong> tail</p>` }),
    APP,
    NOW,
  )
  const lines = message.text.split('\n')

  assertEquals(lines.slice(3), ['📍 Room &lt;4&gt;', '', '📝 <b>Agenda</b>', `<b>${'a'.repeat(600)}…</b>`])
})

Deno.test('a reminder leaves out the Join button when the link is not https', () => {
  const message = buildReminderMessage(reminder({ meeting_url: 'javascript:alert(1)' }), APP, NOW)
  assertEquals(message.buttons?.map((button) => button.text), ['Open in Planify'])
})

Deno.test('a reminder has no buttons at all when the app address is not https', () => {
  const message = buildReminderMessage(reminder({ meeting_url: null }), 'http://localhost:3000', NOW)
  assertEquals(message.buttons, undefined)
})

Deno.test('a reminder shows only the details that were chosen', () => {
  const full = { location: 'Room 4', note_title: 'Agenda', note_content: '<p>Budget <strong>first</strong></p><ul><li><p>Rent</p></li></ul>' }
  const linesWith = (message_details: string[]) => buildReminderMessage(reminder({ ...full, message_details }), APP, NOW).text.split('\n').slice(3)
  const buttonsWith = (message_details: string[]) =>
    buildReminderMessage(reminder({ ...full, message_details }), APP, NOW).buttons?.map((button) => button.text)

  assertEquals(linesWith(['location', 'meeting', 'organizer', 'notes']), [
    '📍 Room 4',
    '👤 Anna &lt;Karpenko&gt;',
    '',
    '📝 <b>Agenda</b>',
    'Budget <b>first</b>',
    '• Rent',
  ])
  assertEquals(linesWith(['organizer']), ['👤 Anna &lt;Karpenko&gt;'])
  assertEquals(linesWith([]), [])
  assertEquals(buttonsWith(['meeting']), ['Join meeting', 'Open in Planify'])
  assertEquals(buttonsWith([]), ['Open in Planify'])
})

Deno.test('a reminder follows the agreed layout', () => {
  const message = buildReminderMessage(
    reminder({
      title: 'Front Retro',
      location: 'Room 17',
      organizer: 'lead@work.test',
      note_title: 'notes for Front Retro',
      note_content: '<p>explain the state</p><ul><li><p>first</p></li></ul>',
      message_details: ['account_name', 'account_email', 'location', 'meeting', 'organizer', 'notes'],
    }),
    APP,
    NOW,
  )

  assertEquals(
    message.text,
    [
      'Work &lt;main&gt; - me@work.test',
      '<b>Front Retro</b> - Starts in 12 min',
      '',
      '⏰ 14:00–14:30 (Europe/Kyiv)',
      '📍 Room 17',
      '👤 lead@work.test',
      '',
      '📝 <b>notes for Front Retro</b>',
      'explain the state',
      '• first',
    ].join('\n'),
  )
})

Deno.test('the account line shows the name, the address, both or nothing', () => {
  const firstLine = (over: Record<string, unknown>) => buildReminderMessage(reminder(over), APP, NOW).text.split('\n')[0]
  const title = '<b>Design review</b> - Starts in 12 min'

  assertEquals(firstLine({ message_details: ['account_name'] }), 'Work &lt;main&gt;')
  assertEquals(firstLine({ message_details: ['account_email'] }), 'me@work.test')
  assertEquals(firstLine({ message_details: [] }), title)
  assertEquals(firstLine({ message_details: ['account_name', 'account_email'], account_name: null }), 'me@work.test')
  assertEquals(firstLine({ message_details: ['account_name', 'account_email'], account_name: null, account_email: null }), title)
  assertEquals(firstLine({ message_details: ['account_name'], account_name: 'N'.repeat(300) }), `${'N'.repeat(80)}…`)
})

const noDetails = { location: null, meeting_url: null, organizer: null, notes: [] as string[] }

const agendaEvents = [
  { id: 'c', title: 'Late call', start_at: '2026-12-18T21:30:00.000Z', end_at: '2026-12-18T22:30:00.000Z', all_day: false, ...noDetails },
  { id: 'a', title: 'Conference', start_at: '2026-12-18T00:00:00.000Z', end_at: '2026-12-19T00:00:00.000Z', all_day: true, ...noDetails },
  { id: 'b', title: 'Standup', start_at: '2026-12-18T08:00:00.000Z', end_at: '2026-12-18T08:15:00.000Z', all_day: false, ...noDetails },
  { id: 'd', title: 'Next day early', start_at: '2026-12-18T22:30:00.000Z', end_at: '2026-12-18T23:00:00.000Z', all_day: false, ...noDetails },
  { id: 'e', title: 'Yesterday all day', start_at: '2026-12-17T00:00:00.000Z', end_at: '2026-12-18T00:00:00.000Z', all_day: true, ...noDetails },
]

Deno.test('eventsOnDay keeps the events of the local day: all-day first, then by start', () => {
  assertEquals(eventsOnDay(agendaEvents, '2026-12-18', 'Europe/Kyiv').map((event) => event.id), ['a', 'b', 'c'])
  assertEquals(eventsOnDay(agendaEvents, '2026-12-19', 'Europe/Kyiv').map((event) => event.id), ['c', 'd'])
})

const longEvents = [
  { id: 'google', title: 'Conference', start_at: '2026-12-16T00:00:00.000Z', end_at: '2026-12-19T00:00:00.000Z', all_day: true, ...noDetails },
  { id: 'own', title: 'Vacation', start_at: '2026-12-16T00:00:00.000Z', end_at: '2026-12-18T12:00:00.000Z', all_day: true, ...noDetails },
  { id: 'night', title: 'Night shift', start_at: '2026-12-17T20:00:00.000Z', end_at: '2026-12-18T04:00:00.000Z', all_day: false, ...noDetails },
  { id: 'trip', title: 'Trip', start_at: '2026-12-17T10:00:00.000Z', end_at: '2026-12-19T10:00:00.000Z', all_day: false, ...noDetails },
  { id: 'over', title: 'Ended at midnight', start_at: '2026-12-17T20:00:00.000Z', end_at: '2026-12-17T22:00:00.000Z', all_day: false, ...noDetails },
]

Deno.test('eventsOnDay keeps events that began earlier and still run', () => {
  assertEquals(eventsOnDay(longEvents, '2026-12-18', 'Europe/Kyiv').map((event) => event.id), ['google', 'own', 'trip', 'night'])
  assertEquals(eventsOnDay(longEvents, '2026-12-19', 'Europe/Kyiv').map((event) => event.id), ['trip'])
})

Deno.test('the agenda says until when an event from yesterday runs', () => {
  const { text } = buildAgendaMessage('Today', '2026-12-18', longEvents, 'Europe/Kyiv', APP, new Date('2026-12-18T01:00:00.000Z'), [])

  assertEquals(text.includes('Until 06:00 — '), true)
  assertEquals(text.match(/All day — /g)?.length, 3)
})

const MORNING = new Date('2026-12-18T07:00:00.000Z')
const eventLink = (id: string, text: string, date = '2026-12-18') =>
  `<a href="https://planify.example/app/calendar/?eventId=${id}&amp;date=${date}">${text}</a>`

Deno.test('the agenda lists the day in the user zone and links every event', () => {
  const message = buildAgendaMessage('Today', '2026-12-18', agendaEvents, 'Europe/Kyiv', APP, MORNING, [])

  assertEquals(
    message.text,
    [
      '<b>Today, Fri, 18 Dec</b>',
      '',
      `All day — ${eventLink('a', 'Conference')}`,
      `10:00–10:15 — ${eventLink('b', 'Standup')}`,
      `23:30–00:30 — ${eventLink('c', 'Late call')}`,
    ].join('\n'),
  )
  assertEquals(message.buttons, [{ text: 'Open calendar', url: 'https://planify.example/app/calendar/?date=2026-12-18' }])
})

Deno.test('the agenda crosses out timed events that have ended', () => {
  const rowsAt = (now: string) =>
    buildAgendaMessage('Today', '2026-12-18', agendaEvents, 'Europe/Kyiv', APP, new Date(now), []).text.split('\n').slice(2, 5)

  assertEquals(rowsAt('2026-12-18T08:14:59.000Z').some((row) => row.includes('<s>')), false)
  assertEquals(rowsAt('2026-12-18T08:15:00.000Z'), [
    `All day — ${eventLink('a', 'Conference')}`,
    `<s>10:00–10:15 — ${eventLink('b', 'Standup')}</s>`,
    `23:30–00:30 — ${eventLink('c', 'Late call')}`,
  ])
})

Deno.test('the agenda names the zone only when it had to fall back to UTC', () => {
  const lastLine = (zone: string) => buildAgendaMessage('Today', '2026-12-18', agendaEvents, zone, APP, MORNING, []).text.split('\n').at(-1)

  assertEquals(lastLine('UTC'), 'Times are in UTC.')
  assertEquals(lastLine('Europe/Kyiv')?.includes('Times are in'), false)
})

Deno.test('the agenda has plain titles when the app address is not https', () => {
  const message = buildAgendaMessage('Today', '2026-12-18', agendaEvents, 'Europe/Kyiv', 'http://localhost:3000', MORNING, [])
  assertEquals(message.text.split('\n')[3], '10:00–10:15 — Standup')
})

const detailed = {
  id: 'f',
  title: 'Design review',
  start_at: '2026-12-18T09:00:00.000Z',
  end_at: '2026-12-18T10:00:00.000Z',
  all_day: false,
  location: 'Room <4>',
  meeting_url: 'https://meet.google.com/abc?a=1&b=2',
  organizer: 'Anna',
  notes: ['Agenda', 'Budget & plan'],
}
const detailRows = (details: string[], now = MORNING, event: AgendaEvent = detailed) =>
  buildAgendaMessage('Today', '2026-12-18', [event], 'Europe/Kyiv', APP, now, details).text.split('\n').slice(3)

Deno.test('the agenda shows only the details that were chosen, under the event', () => {
  assertEquals(detailRows(['location', 'meeting', 'organizer', 'notes']), [
    '      📍 Room &lt;4&gt;',
    '      👤 Anna',
    '      🎥 <a href="https://meet.google.com/abc?a=1&amp;b=2">Join meeting</a>',
    '      📝 Agenda, Budget &amp; plan',
  ])
  assertEquals(detailRows(['notes']), ['      📝 Agenda, Budget &amp; plan'])
  assertEquals(detailRows([]), [])
})

Deno.test('the agenda leaves out empty details and meeting links that are not https', () => {
  const every = ['location', 'meeting', 'organizer', 'notes']
  assertEquals(detailRows(every, MORNING, { ...detailed, ...noDetails, location: '  ', meeting_url: 'javascript:alert(1)' }), [])
})

Deno.test('an event that has ended stays on one crossed-out line', () => {
  const every = ['location', 'meeting', 'organizer', 'notes']
  assertEquals(detailRows(every, new Date('2026-12-18T10:00:00.000Z')), [])
})

Deno.test('a busy day with every detail stays within the Telegram limit and says how many are left out', () => {
  const long = Array.from({ length: 30 }, (_, index) => ({
    ...detailed,
    id: `f${index}`,
    title: 'T'.repeat(200),
    location: 'L'.repeat(200),
    organizer: 'O'.repeat(200),
    notes: ['N'.repeat(200)],
  }))
  const { text } = buildAgendaMessage('Today', '2026-12-18', long, 'Europe/Kyiv', APP, MORNING, ['location', 'meeting', 'organizer', 'notes'])
  const shown = text.split('\n').filter((line) => line.includes('TTT')).length

  assertEquals(text.replace(/<[^>]+>/g, '').length <= 4096, true)
  assertEquals(shown > 5, true)
  assertEquals(text.includes(`…and ${30 - shown} more`), true)
})

Deno.test('the agenda says so when the day is empty', () => {
  const message = buildAgendaMessage('Tomorrow', '2026-12-20', agendaEvents, 'Europe/Kyiv', APP, MORNING, [])
  assertEquals(message.text, '<b>Tomorrow, Sun, 20 Dec</b>\n\nNothing planned.')
})

Deno.test('the connected message names every lead time', () => {
  assertEquals(connectedMessage([15]).text.includes('I will remind you 15 minutes before each event.'), true)
  assertEquals(connectedMessage([60]).text.includes('I will remind you 1 hour before each event.'), true)
  assertEquals(connectedMessage([10, 1]).text.includes('I will remind you 10 minutes and 1 minute before each event.'), true)
  assertEquals(connectedMessage([60, 10]).text.includes('I will remind you 1 hour and 10 minutes before each event.'), true)
  assertEquals(connectedMessage([60, 30, 5]).text.includes('I will remind you 1 hour, 30 minutes and 5 minutes before each event.'), true)
})

Deno.test('the expired link message points back to Settings', () => {
  const message = expiredLinkMessage(APP)
  assertEquals(message.buttons, [{ text: 'Open Settings', url: 'https://planify.example/app/settings/' }])
})

Deno.test('the settings message shows the reminders, the details and the zone in use', () => {
  assertEquals(
    settingsMessage(
      {
        leadMinutes: [30],
        messageDetails: ['account_name', 'account_email', 'location', 'meeting', 'organizer', 'notes'],
        notificationTypes: ['event_created', 'event_cancelled'],
        timeZone: 'Europe/Kyiv',
      },
      APP,
    ).text,
    [
      'Reminders: 30 minutes before an event',
      'Messages show: account name, account email, location, meeting link, organizer and notes',
      'News about: new events and cancelled events',
      'Time zone: Europe/Kyiv',
      '',
      'Change these in Planify → Settings.',
    ].join('\n'),
  )
  assertEquals(settingsMessage({ leadMinutes: [5], messageDetails: [], notificationTypes: [], timeZone: null }, APP).text.split('\n').slice(1, 4), [
    'Messages show: title and time only',
    'News about: nothing',
    'Time zone: UTC. Open Planify once and I will use yours.',
  ])
  assertEquals(settingsMessage({ leadMinutes: [60, 10], messageDetails: ['notes'], notificationTypes: [], timeZone: null }, APP).text.split('\n').slice(0, 2), [
    'Reminders: 1 hour and 10 minutes before an event',
    'Messages show: notes',
  ])
})

Deno.test('a reminder cuts a very long title and place so the message stays within the limit', () => {
  const message = buildReminderMessage(reminder({ title: 'T'.repeat(500), location: 'L'.repeat(500) }), APP, NOW)
  const [title, , , place] = message.text.split('\n')

  assertEquals(title, `<b>${'T'.repeat(200)}…</b> - Starts in 12 min`)
  assertEquals(place, `📍 ${'L'.repeat(200)}…`)
})

Deno.test('the agenda cuts long titles and stops after 30 events', () => {
  const busy = Array.from({ length: 34 }, (_, index) => ({
    id: `e${index}`,
    title: index === 0 ? 'X'.repeat(120) : `Event ${index}`,
    start_at: `2026-12-18T${String(8 + Math.floor(index / 4)).padStart(2, '0')}:${String((index % 4) * 15).padStart(2, '0')}:00.000Z`,
    end_at: '2026-12-18T20:00:00.000Z',
    all_day: false,
    ...noDetails,
  }))
  const lines = buildAgendaMessage('Today', '2026-12-18', busy, 'Europe/Kyiv', APP, MORNING, []).text.split('\n')

  assertEquals(lines[2], `10:00–22:00 — ${eventLink('e0', `${'X'.repeat(80)}…`)}`)
  assertEquals(lines.slice(2).indexOf('…and 4 more'), 30)
  assertEquals(lines.length, 2 + 30 + 1)
})

Deno.test('a reminder names only a priority that stands out', () => {
  const textOf = (priority?: string) => buildReminderMessage(reminder({ priority }), APP, NOW).text

  assertEquals(textOf('high').includes('❗ High priority'), true)
  assertEquals(textOf('low').includes('🔽 Low priority'), true)
  assertEquals(textOf('normal').includes('priority'), false)
  assertEquals(textOf().includes('priority'), false)
})
