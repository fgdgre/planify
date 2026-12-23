import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeClient } from '@shared/api/demo/fake-client'
import { DEMO_USER_ID } from '@shared/api/demo/seed'

await vi.hoisted(async () => {
  const vue = await import('vue')
  Object.assign(globalThis, { computed: vue.computed, ref: vue.ref, storeToRefs: (store: object) => store })
})

const showErrorToast = vi.fn()
let db: ReturnType<typeof createFakeClient>

vi.mock('@shared/api/supabase', () => ({
  useDb: () => ({ from: (table: string) => db.from(table as never) }),
}))
vi.mock('@shared/lib/toast', () => ({
  useToast: () => ({ showErrorToast, showSuccessToast: vi.fn() }),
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

const { useNoteConflict } = await import('@features/notes/composables/note-conflict')

const N1 = '00000000-0000-4000-8000-0000000000a1'
const OPENED = '2026-10-01T10:00:00.000Z'
const CHANGED = '2026-10-01T10:05:00.000Z'
const MINE = { title: 'Retro', content: '<p>mine</p>', updated_at: '2026-10-01T10:10:00.000Z' }

const stored = async () => (await db.from('notes').select('*').eq('id', N1).maybeSingle()).data as { title: string; content: string; updated_at: string } | null
const changeElsewhere = (content = '<p>theirs</p>', updated_at = CHANGED) => db.from('notes').update({ content, updated_at }).eq('id', N1)
const asked = () => vi.waitFor(() => {
  const { conflict } = useNoteConflict()
  if (!conflict.value) throw new Error('nobody was asked')
  return conflict.value
})

describe('saving a note that was changed meanwhile', () => {
  beforeEach(() => {
    showErrorToast.mockClear()
    useNoteConflict().answer('cancel')
    db = createFakeClient({
      calendar_events: [],
      google_accounts: [],
      settings: [],
      notifications: [],
      notes: [{ id: N1, title: 'Retro', content: '<p>first</p>', content_text: null, user_id: DEMO_USER_ID, created_at: OPENED, updated_at: OPENED }],
      note_events: [],
    })
  })

  it('saves at once when nobody touched it', async () => {
    const saved = await useNotes().updateNote(N1, MINE, { basedOn: OPENED })

    expect(saved?.content).toBe('<p>mine</p>')
    expect(useNoteConflict().conflict.value).toBeNull()
  })

  it('writes nothing until the person decides', async () => {
    await changeElsewhere()
    const saving = useNotes().updateNote(N1, MINE, { basedOn: OPENED })

    expect((await asked()).content).toBe('<p>theirs</p>')
    expect((await stored())?.content).toBe('<p>theirs</p>')

    useNoteConflict().answer('cancel')
    expect(await saving).toBeNull()
    expect((await stored())?.content).toBe('<p>theirs</p>')
    expect(useNoteConflict().conflict.value).toBeNull()
    expect(showErrorToast).not.toHaveBeenCalled()
  })

  it('saves mine when I choose it', async () => {
    await changeElsewhere()
    const saving = useNotes().updateNote(N1, MINE, { basedOn: OPENED })
    await asked()
    useNoteConflict().answer('mine')

    expect((await saving)?.content).toBe('<p>mine</p>')
    expect((await stored())?.content).toBe('<p>mine</p>')
  })

  it('returns the other version when I choose that one', async () => {
    await changeElsewhere()
    const saving = useNotes().updateNote(N1, MINE, { basedOn: OPENED })
    await asked()
    useNoteConflict().answer('theirs')

    expect(await saving).toMatchObject({ content: '<p>theirs</p>', updated_at: CHANGED })
    expect((await stored())?.content).toBe('<p>theirs</p>')
  })

  it('asks again when the note changes while the question is open', async () => {
    await changeElsewhere()
    const saving = useNotes().updateNote(N1, MINE, { basedOn: OPENED })
    await asked()
    await changeElsewhere('<p>newer</p>', '2026-10-01T10:06:00.000Z')
    useNoteConflict().answer('mine')

    expect(await vi.waitFor(async () => (await asked()).content)).toBe('<p>newer</p>')
    useNoteConflict().answer('theirs')
    expect((await saving)?.content).toBe('<p>newer</p>')
  })

  it('does not ask when both versions say the same', async () => {
    await changeElsewhere('<p>mine</p>')

    expect(await useNotes().updateNote(N1, MINE, { basedOn: OPENED })).toMatchObject({ content: '<p>mine</p>', updated_at: CHANGED })
    expect(useNoteConflict().conflict.value).toBeNull()
  })

  it('says when the note is gone', async () => {
    await db.from('notes').delete().eq('id', N1)

    expect(await useNotes().updateNote(N1, MINE, { basedOn: OPENED })).toBeNull()
    expect(showErrorToast).toHaveBeenCalledOnce()
  })
})
