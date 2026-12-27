import type { NoteCard } from '@shared/types/note'

export const NOTE_SECTIONS = ['coming', 'past', 'alone'] as const
export type NoteSection = (typeof NOTE_SECTIONS)[number]
export type NotesTab = NoteSection | 'all'

export interface NotesFilter {
  person?: string
  account?: string
}

export const NOTES_PAGE_SIZE = 20
export const NOTES_PREVIEW_SIZE = 4

const noTotals = (): Record<NoteSection, number> => ({ coming: 0, past: 0, alone: 0 })
const noLists = (): Record<NoteSection, NoteCard[]> => ({ coming: [], past: [], alone: [] })

export const useNotesStore = defineStore('notes', () => {
  const tab = ref<NotesTab>('all')
  const search = ref('')
  const filter = ref<NotesFilter>({})
  const totals = ref(noTotals())
  const lists = ref(noLists())
  const loading = ref(false)
  const isLoaded = ref(false)
  const changes = ref(0)

  const totalOfAll = computed(() => NOTE_SECTIONS.reduce((sum, section) => sum + totals.value[section], 0))
  const hasMore = computed(() => tab.value !== 'all' && lists.value[tab.value].length < totals.value[tab.value])
  const isFiltering = computed(() => search.value.trim().length > 0 || Boolean(filter.value.person || filter.value.account))

  const setTab = (value: NotesTab) => {
    tab.value = value
  }

  const setSearch = (value: string) => {
    search.value = value
  }

  const setFilter = (change: Partial<NotesFilter>) => {
    filter.value = { ...filter.value, ...change }
  }

  const clearFilters = () => {
    search.value = ''
    filter.value = {}
  }

  const setTotals = (rows: { section: string; total: number }[]) => {
    totals.value = { ...noTotals(), ...Object.fromEntries(rows.map(({ section, total }) => [section, total])) }
    isLoaded.value = true
  }

  const setList = (section: NoteSection, notes: NoteCard[]) => {
    lists.value = { ...lists.value, [section]: notes }
  }

  const setLoading = (value: boolean) => {
    loading.value = value
  }

  const noteChanged = () => {
    changes.value += 1
  }

  const reset = () => {
    clearFilters()
    tab.value = 'all'
    totals.value = noTotals()
    lists.value = noLists()
    loading.value = false
    isLoaded.value = false
  }

  return {
    tab,
    search,
    filter,
    totals,
    lists,
    loading,
    isLoaded,
    changes,
    totalOfAll,
    hasMore,
    isFiltering,
    setTab,
    setSearch,
    setFilter,
    clearFilters,
    setTotals,
    setList,
    setLoading,
    noteChanged,
    reset,
  }
})
