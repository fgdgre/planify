import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeClient } from '@shared/api/demo/fake-client'
import { DEMO_USER_ID } from '@shared/api/demo/seed'

await vi.hoisted(async () => {
  const vue = await import('vue')
  Object.assign(globalThis, { computed: vue.computed, ref: vue.ref, storeToRefs: (store: object) => store })
})

let db: ReturnType<typeof createFakeClient>

vi.mock('@shared/api/supabase', () => ({
  useDb: () => ({ from: (table: string) => db.from(table as never) }),
}))
vi.mock('@shared/lib/toast', () => ({
  useToast: () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }),
}))
vi.mock('@entities/user', async () => {
  const { ref } = await import('vue')
  return { useUserStore: () => ({ user: ref({ id: DEMO_USER_ID }) }) }
})
const notesStore = {
  loading: false,
  hasMore: true,
  page: 0,
  search: '',
  notes: [] as Array<{ id: string }>,
  filters: { linked: 'all', dateFrom: null, dateTo: null } as { linked: string; dateFrom: string | null; dateTo: string | null },
  setLoading: vi.fn(),
  addNote: vi.fn(),
  updateNoteInList: vi.fn(),
  removeNote: vi.fn(),
  resetList: vi.fn(),
  setTotal: vi.fn(),
  setPage: vi.fn(),
  appendNotes: vi.fn(),
  setNotes: (notes: Array<{ id: string }>) => { notesStore.notes = notes },
}

vi.mock('@features/notes/stores/notes', () => ({
  NOTES_PAGE_SIZE: 20,
  useNotesStore: () => notesStore,
}))

const { useNotes } = await import('@features/notes/composables/notes')

const N1 = '00000000-0000-4000-8000-0000000000a1'
const N2 = '00000000-0000-4000-8000-0000000000a2'
const short = (value: string) => value.replace(N1, 'n1').replace(N2, 'n2')

const event = (id: string) => ({ id, google_account_id: null, start_at: '2026-10-22T09:00:00Z', end_at: '2026-10-22T10:00:00Z' })
const note = (id: string) => ({
  id,
  title: id,
  content: '',
  content_text: null,
  user_id: DEMO_USER_ID,
  created_at: '2026-10-01T10:00:00.000Z',
  updated_at: '2026-10-01T10:00:00.000Z',
})

const links = async () => {
  const { data } = await db.from('note_events').select('note_id, calendar_event_id')
  return (data ?? []).map((link) => short(`${link.note_id}:${link.calendar_event_id}`)).sort()
}

describe('note to event links', () => {
  beforeEach(() => {
    db = createFakeClient({
      calendar_events: [event('e1'), event('e2'), event('e3')] as never,
      google_accounts: [],
      settings: [],
      notifications: [],
      notes: [note(N1), note(N2)],
      note_events: [],
    })
  })

  it('links one note to several events, once each', async () => {
    const { linkNoteToEvents, fetchNoteEventIds } = useNotes()

    expect(await linkNoteToEvents(N1, ['e1', 'e2'])).toBe(true)
    expect(await linkNoteToEvents(N1, ['e2'])).toBe(true)

    expect(await links()).toEqual(['n1:e1', 'n1:e2'])
    expect((await fetchNoteEventIds(N1))?.sort()).toEqual(['e1', 'e2'])
  })

  it('unlinking from one event keeps the other links and the note', async () => {
    const { linkNoteToEvents, unlinkNoteFromEvents } = useNotes()
    await linkNoteToEvents(N1, ['e1', 'e2'])
    await linkNoteToEvents(N2, ['e1'])

    expect(await unlinkNoteFromEvents(N1, ['e1'])).toBe(true)

    expect(await links()).toEqual(['n1:e2', 'n2:e1'])
    const { data } = await db.from('notes').select('id').eq('id', N1)
    expect(data).toHaveLength(1)
  })

  it('moving swaps one event for another and reports the change', async () => {
    const { linkNoteToEvents, setNoteEvents } = useNotes()
    await linkNoteToEvents(N1, ['e1', 'e2'])

    const changes = await setNoteEvents(N1, ['e1', 'e2'], ['e2', 'e3'])

    expect(changes).toEqual({ added: ['e3'], removed: ['e1'] })
    expect(await links()).toEqual(['n1:e2', 'n1:e3'])
  })

  it('lists the notes linked to a set of events', async () => {
    const { linkNoteToEvents, fetchNoteLinksForEvents } = useNotes()
    await linkNoteToEvents(N1, ['e1', 'e2'])
    await linkNoteToEvents(N2, ['e3'])

    const found = await fetchNoteLinksForEvents(['e2', 'e3'])

    expect(found?.map((link) => short(`${link.note_id}:${link.calendar_event_id}`)).sort()).toEqual(['n1:e2', 'n2:e3'])
    expect(await fetchNoteLinksForEvents([])).toEqual([])
  })

  it('deleting an event drops its links but keeps the note', async () => {
    const { linkNoteToEvents, fetchNoteEventIds } = useNotes()
    await linkNoteToEvents(N1, ['e1', 'e2'])

    await db.from('calendar_events').delete().eq('id', 'e1')

    expect(await fetchNoteEventIds(N1)).toEqual(['e2'])
    const { data } = await db.from('notes').select('id').eq('id', N1)
    expect(data).toHaveLength(1)
  })

  it.each([
    ['all', ['n1', 'n2']],
    ['linked', ['n1']],
    ['unlinked', ['n2']],
  ])('the %s filter on the notes page counts any link', async (filter, expected) => {
    const { linkNoteToEvents, fetchNotes } = useNotes()
    await linkNoteToEvents(N1, ['e1', 'e2'])
    notesStore.filters.linked = filter
    notesStore.notes = []

    await fetchNotes({ reset: true })

    expect(notesStore.notes.map((n) => short(n.id)).sort()).toEqual(expected)
  })
})
