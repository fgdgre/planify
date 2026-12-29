import { beforeEach, describe, expect, it } from 'vitest'
import { createFakeClient } from '@shared/api/demo/fake-client'
import { createSeed } from '@shared/api/demo/seed'

const NOW = new Date(2026, 11, 22, 10, 35)

describe('filters in the demo work like the database', () => {
  let db: ReturnType<typeof createFakeClient>

  beforeEach(() => {
    db = createFakeClient(createSeed(NOW))
  })

  const titles = async (args: Record<string, unknown>) => ((await db.rpc('filter_events', args)).data ?? []).map((event) => event.title)

  it('finds events of a person, who organizes or is a guest', async () => {
    const options = (await db.rpc('event_filter_options')).data as { people: { email: string; name: string; total: number }[] }
    const jordan = options.people.find((person) => person.name === 'Jordan Lee')!

    const found = await titles({ person: jordan.email })
    expect(found).toHaveLength(jordan.total)
    expect(found).toContain('Client call')
    expect(found).toContain('Design sync')
    expect(options.people.map((person) => person.email)).not.toContain('alex@acme.com')
  })

  it('combines filters', async () => {
    expect(await titles({ own_events: true, has_note: true })).toEqual(['Prepare demo for Studio'])
    expect(await titles({ term: 'JORDAN', kind: 'call' })).toContain('Studio demo')
    expect(await titles({ kind: 'cancelled' })).toEqual(['Yoga class'])
    expect(await titles({ answer: 'needsAction' })).toContain('Studio demo')
    expect(await titles({ from_time: '2030-01-01T00:00:00Z' })).toEqual([])
  })

  it('counts what each filter would find', async () => {
    const { data } = await db.rpc('event_filter_options')
    const options = data as { own: number; with_note: number; without_note: number; accounts: Record<string, number> }

    expect(options.own).toBe((await titles({ own_events: true })).length)
    expect(options.with_note).toBe((await titles({ has_note: true })).length)
    expect(options.with_note + options.without_note).toBe((await titles({})).length)
  })

  it('groups notes, and each note is in one group', async () => {
    const { data } = await db.rpc('note_sections')
    const totals = Object.fromEntries((data ?? []).map(({ section, total }) => [section, total]))

    expect(Object.values(totals).reduce((sum, total) => sum + total, 0)).toBe(createSeed(NOW).notes.length)
    expect(totals.alone).toBe(3)

    const alone = (await db.rpc('filter_notes', { in_section: 'alone', page_size: 2 })).data ?? []
    expect(alone.map((note) => note.title)).toEqual(['Groceries', 'Product ideas'])

    const rest = (await db.rpc('filter_notes', { in_section: 'alone', page_size: 2, page_start: 2 })).data ?? []
    expect(rest.map((note) => note.title)).toEqual(['Reading list'])
  })

  it('finds notes by the people of their events', async () => {
    const sections = (await db.rpc('note_sections', { term: 'jordan' })).data ?? []
    const found = (await Promise.all(sections.map(({ section }) => db.rpc('filter_notes', { in_section: section, term: 'jordan' })))).flatMap(({ data }) => data ?? [])

    expect(found.map((note) => note.title)).toContain('Client call: Q4 scope')
    expect(found.find((note) => note.title === 'Client call: Q4 scope')!.event_title).toBe('Client call')
  })
})

describe('priority in the demo works like the database', () => {
  const STANDUP = 'Acme standup'
  let db: ReturnType<typeof createFakeClient>

  beforeEach(() => {
    db = createFakeClient(createSeed(NOW))
  })

  const find = async (importance: string) => (await db.rpc('filter_events', { importance })).data ?? []
  const standups = async () => (await db.from('calendar_events').select('*').eq('title', STANDUP).order('start_at')).data ?? []

  it('takes the priority of the event first, then of the account, then normal', async () => {
    const [first] = await standups()
    await db.from('settings').update({ preferences: { priorities: { [first!.google_account_id!]: 'low' } } }).eq('user_id', first!.user_id)
    await db.rpc('set_event_priority', { target_event_id: first!.id, new_priority: 'high' })

    expect((await find('high')).map((event) => event.id)).toContain(first!.id)
    expect((await find('low')).map((event) => event.title)).toContain(STANDUP)
    expect((await find('normal')).map((event) => event.title)).toContain('Design sync')
  })

  it('changes one date or the whole series, and can go back', async () => {
    const [first, ...others] = await standups()
    await db.rpc('set_event_priority', { target_event_id: first!.id, new_priority: 'high' })
    expect((await standups()).map((event) => event.priority)).toEqual(['high', ...others.map(() => null)])

    await db.rpc('set_event_priority', { target_event_id: first!.id, new_priority: 'low', whole_series: true })
    expect(new Set((await standups()).map((event) => event.priority))).toEqual(new Set(['low']))

    await db.rpc('set_event_priority', { target_event_id: first!.id, new_priority: null as never, whole_series: true })
    expect(new Set((await standups()).map((event) => event.priority))).toEqual(new Set([null]))
  })

  it('counts events by priority', async () => {
    const { priorities } = (await db.rpc('event_filter_options')).data as { priorities: Record<string, number> }
    for (const [priority, total] of Object.entries(priorities)) expect(await find(priority)).toHaveLength(total)
    expect(Object.keys(priorities)).toContain('high')
  })
})
