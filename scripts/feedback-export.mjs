import { existsSync } from 'node:fs'
import { appendFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

const MANAGEMENT_API = 'https://api.supabase.com/v1'
const RATING_LABELS = { 3: 'Great', 2: "It's OK", 1: 'Not good' }
const KIND_LABELS = { idea: 'Idea', problem: 'Problem', other: 'Other' }

const columns = (row) => `
  ${row}.created_at,
  left(${row}.user_id::text, 8) as account,
  ${row}.source,
  ${row}.kind,
  ${row}.rating,
  ${row}.message,
  ${row}.page,
  ${row}.context,
  ${row}.may_contact,
  case when ${row}.may_contact then u.email end as reply_to`

export function projectRefFrom(env = process.env) {
  if (env.SUPABASE_PROJECT_REF) return env.SUPABASE_PROJECT_REF

  const match = /^https:\/\/([a-z0-9]+)\.supabase\.co\/?$/.exec(env.NUXT_PUBLIC_SUPABASE_URL ?? '')
  return match ? match[1] : null
}

const ideaColumns = `
  created_at, 'a visitor', 'visitor', 'idea', null::smallint, message, '/', '{}'::jsonb, false, null`

export function buildQuery({ peek }) {
  if (peek) {
    return `select ${columns('f')}
from public.feedback f
left join auth.users u on u.id = f.user_id
where f.status = 'new'
union all
select ${ideaColumns}
from public.visitor_ideas
where status = 'new'
order by created_at`
  }

  return `with p as (
  update public.feedback
  set status = 'read'
  where status = 'new'
  returning *
), i as (
  update public.visitor_ideas
  set status = 'read'
  where status = 'new'
  returning *
)
select ${columns('p')}
from p
left join auth.users u on u.id = p.user_id
union all
select ${ideaColumns}
from i
order by created_at`
}

export function rowsFrom(payload) {
  if (Array.isArray(payload)) return payload
  if (payload && Array.isArray(payload.result)) return payload.result
  return []
}

const pad = (value) => String(value).padStart(2, '0')

const stamp = (value) => {
  const date = new Date(value)
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`
}

const count = (amount, one, many) => `${amount} ${amount === 1 ? one : many}`

const quote = (text) =>
  String(text)
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n')

const describeApp = (context) => {
  const parts = [context?.release, context?.viewport, context?.language].filter(Boolean)
  return parts.length ? parts.join(', ') : 'unknown'
}

const entry = (title, row) =>
  [
    `### ${title} · ${stamp(row.created_at)} · ${row.page ?? 'unknown page'}`,
    '',
    quote(row.message),
    '',
    `- Account: ${row.account}`,
    `- Reply to: ${row.may_contact && row.reply_to ? row.reply_to : 'not allowed'}`,
    `- App: ${describeApp(row.context)}`,
  ].join('\n')

export function toMarkdown(rows, now = new Date()) {
  const messages = rows.filter((row) => row.source === 'settings' || row.source === 'visitor')
  const answers = rows.filter((row) => row.kind === 'check_in')
  const dismissed = rows.filter((row) => row.kind === 'check_in_dismissed')

  const ratings = answers.length
    ? ` (${[3, 2, 1].map((rating) => `${RATING_LABELS[rating]} ${answers.filter((row) => row.rating === rating).length}`).join(', ')})`
    : ''

  const summary = [
    count(messages.length, 'message', 'messages'),
    `${count(answers.length, 'check-in answer', 'check-in answers')}${ratings}`,
    `${count(dismissed.length, 'check-in dismissed', 'check-ins dismissed')}.`,
  ].join(', ')

  const sections = [
    ...messages.map((row) => entry(KIND_LABELS[row.kind] ?? 'Other', row)),
    ...answers
      .filter((row) => String(row.message ?? '').trim())
      .map((row) => entry(`Check-in: ${RATING_LABELS[row.rating] ?? 'unknown'}`, row)),
  ]

  return [`# Planify feedback, ${stamp(now)} UTC`, '', summary, '', ...sections.flatMap((section) => [section, ''])].join('\n')
}

export async function exportFeedback({ token, projectRef, peek, fetchFn = fetch }) {
  const response = await fetchFn(`${MANAGEMENT_API}/projects/${projectRef}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: buildQuery({ peek }) }),
  })

  if (!response.ok) {
    throw new Error(`Supabase answered ${response.status}. Check SUPABASE_ACCESS_TOKEN and that the feedback table exists.`)
  }

  return rowsFrom(await response.json())
}

const isCli = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href
if (isCli) {
  if (existsSync('.env')) process.loadEnvFile('.env')

  const peek = process.argv.includes('--peek')
  const token = process.env.SUPABASE_ACCESS_TOKEN
  const projectRef = projectRefFrom()

  if (!token || !projectRef) {
    console.error('Set SUPABASE_ACCESS_TOKEN and NUXT_PUBLIC_SUPABASE_URL (in the shell or in .env) and run again.')
    process.exit(1)
  }

  try {
    const now = new Date()
    const rows = await exportFeedback({ token, projectRef, peek })

    if (rows.length === 0) {
      console.log('No new feedback.')
    } else {
      const file = resolve('docs', `feedback-${stamp(now).slice(0, 10)}.md`)
      await mkdir(dirname(file), { recursive: true })
      await appendFile(file, `${toMarkdown(rows, now)}\n`)
      console.log(`${rows.length} new rows written to ${file}${peek ? ' (left as new)' : ' and marked as read'}.`)
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Could not read feedback.')
    process.exit(1)
  }
}
