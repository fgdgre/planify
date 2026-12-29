import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref, shallowRef, watch } from 'vue'
import { createPinia, defineStore, setActivePinia, storeToRefs } from 'pinia'
import { createFakeClient } from '@shared/api/demo/fake-client'
import { createSeed } from '@shared/api/demo/seed'

for (const [name, value] of Object.entries({ computed, defineStore, ref, shallowRef, storeToRefs, watch })) vi.stubGlobal(name, value)

let db = createFakeClient(createSeed(new Date()))
vi.mock('@shared/api/supabase', () => ({ useDb: () => db }))
vi.mock('@entities/user', () => ({ useUserStore: () => ({ user: { id: 'u1' } }) }))
vi.mock('@shared/lib/toast', () => ({ useToast: () => ({ showErrorToast: vi.fn() }) }))

const { useNoteGroups } = await import('@features/notes/composables/note-groups')
const { useNotesStore } = await import('@features/notes/stores/notes')

describe('groups of notes', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const seed = createSeed(new Date())
    const [first] = seed.notes.slice(3)
    seed.notes.push(...Array.from({ length: 30 }, (_, n) => ({ ...first!, id: `00000000-0000-4000-8000-0000000010${n + 10}`, title: `Extra ${n}` })))
    db = createFakeClient(seed)
  })

  it('shows the first eight of each group, and says how many there are', async () => {
    const { refresh } = useNoteGroups()
    await refresh()
    const store = useNotesStore()

    expect(store.totals.alone).toBe(33)
    expect(store.lists.alone).toHaveLength(8)
    expect(store.totalOfAll).toBe(37)
  })

  it('one group grows in its place, and the others stay', async () => {
    const { refresh, loadMore } = useNoteGroups()
    const store = useNotesStore()
    await refresh()
    const coming = store.lists.coming.map((note) => note.id)

    await loadMore('alone')
    expect(store.lists.alone).toHaveLength(20)
    await loadMore('alone')
    await loadMore('alone')
    expect(store.lists.alone).toHaveLength(33)
    expect(new Set(store.lists.alone.map((note) => note.id)).size).toBe(33)
    expect(store.lists.coming.map((note) => note.id)).toEqual(coming)

    store.showLess('alone')
    expect(store.lists.alone).toHaveLength(8)
  })

  it('a refresh keeps what was opened and closed', async () => {
    const { refresh, loadMore } = useNoteGroups()
    const store = useNotesStore()
    await refresh()
    await loadMore('alone')
    store.toggle('past')
    await refresh()

    expect(store.lists.alone).toHaveLength(20)
    expect(store.closed).toEqual(['past'])
    store.toggle('past')
    expect(store.closed).toEqual([])
  })

  it('a slow old answer does not replace a new one', async () => {
    const { refresh } = useNoteGroups()
    const store = useNotesStore()
    store.setSearch('groceries')
    const old = refresh()
    store.setSearch('reading')
    await Promise.all([refresh(), old])

    expect(store.lists.alone.map((note) => note.title)).toEqual(['Reading list'])
    expect(store.totalOfAll).toBe(1)
  })
})
