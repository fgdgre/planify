import type { FakeTable, Row } from './fake-query'

type Tables = Record<string, FakeTable>
type Args = Record<string, any>
type Person = { email: string; name: string | null }

const clone = <T>(value: T): T => structuredClone(value)

const hasText = (term: unknown, ...fields: unknown[]) => {
  const wanted = String(term ?? '').trim().toLowerCase()
  return !wanted || fields.some((field) => typeof field === 'string' && field.toLowerCase().includes(wanted))
}

const peopleOf = (tables: Tables, event: Row): Person[] => {
  const own = tables.google_accounts!.rows.map((account) => account.email)
  const guests = tables.event_guests!.rows.filter((guest) => guest.event_id === event.id)
  const everybody = [{ email: event.organizer_email, name: event.organizer_name }, ...guests]
  const people = new Map<string, Person>()

  for (const { email, name } of everybody) {
    if (email && !own.includes(email)) people.set(email, { email, name: name ?? people.get(email)?.name ?? null })
  }

  return [...people.values()]
}

const notesOf = (tables: Tables, eventId: string) => tables.note_events!.rows.filter((link) => link.calendar_event_id === eventId)

const KINDS: Record<string, (event: Row) => boolean> = {
  call: (event) => Boolean(event.meeting_url),
  repeats: (event) => Boolean(event.recurring_event_id),
  all_day: (event) => event.all_day,
  cancelled: (event) => event.status === 'cancelled',
}

const priorityOf = (tables: Tables, event: Row): string =>
  event.priority ?? tables.settings!.rows[0]?.preferences?.priorities?.[event.google_account_id ?? 'internal'] ?? 'normal'

const timeOf = (value: string) => new Date(value).getTime()

function filterEvents(tables: Tables, args: Args) {
  const distance = (event: Row) => Math.abs(timeOf(event.start_at) - Date.now())

  return tables.calendar_events!.rows
    .filter((event) => {
      const people = peopleOf(tables, event)

      return (!args.account || event.google_account_id === args.account)
        && (!args.own_events || event.is_internal)
        && (!args.answer || event.response_status === args.answer)
        && (args.has_note == null || args.has_note === notesOf(tables, event.id).length > 0)
        && (!args.kind || Boolean(KINDS[args.kind]?.(event)))
        && (!args.importance || priorityOf(tables, event) === args.importance)
        && (!args.from_time || timeOf(event.end_at) >= timeOf(args.from_time))
        && (!args.to_time || timeOf(event.start_at) <= timeOf(args.to_time))
        && (!args.person || people.some(({ email }) => email === args.person))
        && hasText(args.term, event.title, event.description, event.location, ...people.flatMap(({ name, email }) => [name, email]))
    })
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, args.max_rows ?? 300)
}

function filterOptions(tables: Tables) {
  const events = tables.calendar_events!.rows
  const people = new Map<string, Person & { total: number }>()
  const countBy = (values: (string | null)[]) => {
    const totals: Record<string, number> = {}
    for (const value of values) if (value) totals[value] = (totals[value] ?? 0) + 1
    return totals
  }

  for (const person of events.flatMap((event) => peopleOf(tables, event))) {
    const known = people.get(person.email)
    people.set(person.email, { email: person.email, name: person.name ?? known?.name ?? null, total: (known?.total ?? 0) + 1 })
  }

  const withNote = events.filter((event) => notesOf(tables, event.id).length).length

  return {
    people: [...people.values()].sort((a, b) => b.total - a.total || a.email.localeCompare(b.email)),
    accounts: countBy(events.map((event) => event.google_account_id)),
    own: events.filter((event) => event.is_internal).length,
    answers: countBy(events.map((event) => event.response_status)),
    priorities: countBy(events.map((event) => priorityOf(tables, event))),
    with_note: withNote,
    without_note: events.length - withNote,
    ...Object.fromEntries(Object.entries(KINDS).map(([kind, matches]) => [kind, events.filter(matches).length])),
  }
}

function groupedNotes(tables: Tables, { term, person, account }: Args) {
  return tables.notes!.rows.flatMap((note) => {
    const ids = tables.note_events!.rows.filter((link) => link.note_id === note.id).map((link) => link.calendar_event_id)
    const events = tables.calendar_events!.rows.filter((event) => ids.includes(event.id))
    const people = events.flatMap((event) => peopleOf(tables, event))

    if (account && !events.some((event) => event.google_account_id === account)) return []
    if (person && !people.some(({ email }) => email === person)) return []
    if (!hasText(term, note.title, note.content_text, ...people.flatMap(({ name, email }) => [name, email]))) return []

    const byStart = [...events].sort((a, b) => timeOf(a.start_at) - timeOf(b.start_at))
    const coming = byStart.find((event) => timeOf(event.end_at) > Date.now() && event.status !== 'cancelled')
    const event = coming ?? byStart.at(-1)
    const section = coming ? 'coming' : event ? 'past' : 'alone'

    return [{ note, event, section, count: events.length, sortAt: timeOf(event?.start_at ?? note.updated_at) }]
  })
}

function noteSections(tables: Tables, args: Args) {
  const totals = new Map<string, number>()
  for (const { section } of groupedNotes(tables, args)) totals.set(section, (totals.get(section) ?? 0) + 1)
  return [...totals].map(([section, total]) => ({ section, total }))
}

function filterNotes(tables: Tables, args: Args) {
  const start = args.page_start ?? 0

  return groupedNotes(tables, args)
    .filter(({ section }) => section === args.in_section)
    .sort((a, b) => (args.in_section === 'coming' ? a.sortAt - b.sortAt : b.sortAt - a.sortAt) || a.note.id.localeCompare(b.note.id))
    .slice(start, start + (args.page_size ?? 20))
    .map(({ note, event, count }) => ({
      ...note,
      event_id: event?.id ?? null,
      event_title: event?.title ?? null,
      event_start_at: event?.start_at ?? null,
      event_all_day: event?.all_day ?? null,
      event_account_id: event?.google_account_id ?? null,
      event_count: count,
    }))
}

const FILTERS: Record<string, (tables: Tables, args: Args) => unknown> = {
  filter_events: filterEvents,
  event_filter_options: filterOptions,
  note_sections: noteSections,
  filter_notes: filterNotes,
}

export const runFakeFilter = (tables: Tables, name: string, args: Args = {}) =>
  FILTERS[name] ? { data: clone(FILTERS[name](tables, args)), error: null } : null
