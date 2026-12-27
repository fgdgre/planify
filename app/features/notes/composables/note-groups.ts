import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import { useToast } from '@shared/lib/toast'
import { useUserStore } from '@entities/user'
import { NOTE_SECTIONS, NOTES_PAGE_SIZE, NOTES_PREVIEW_SIZE, useNotesStore } from '../stores/notes'
import type { NoteSection, NotesTab } from '../stores/notes'

let latest = 0

export const useNoteGroups = () => {
  const supabase = useDb()
  const store = useNotesStore()
  const userStore = useUserStore()

  const fail = (message: string) => {
    useToast().showErrorToast({ title: 'Error', description: message })
    return null
  }

  const wanted = () => ({
    term: store.search.trim() || undefined,
    person: store.filter.person,
    account: store.filter.account,
  })

  const loadPage = async (section: NoteSection, size: number, start = 0) => {
    const { data, error } = await supabase.rpc(API.RPC.FILTER_NOTES, { in_section: section, ...wanted(), page_size: size, page_start: start })
    return error ? fail(error.message) : data ?? []
  }

  const loadFromStart = async (section: NoteSection) => {
    if (store.tab === 'all') return loadPage(section, NOTES_PREVIEW_SIZE)

    const pages = Math.max(1, Math.ceil(store.lists[section].length / NOTES_PAGE_SIZE))
    const notes = await Promise.all(Array.from({ length: pages }, (_, page) => loadPage(section, NOTES_PAGE_SIZE, page * NOTES_PAGE_SIZE)))
    return notes.some((page) => !page) ? null : notes.flatMap((page) => page!)
  }

  const loadTotals = async () => {
    const { data, error } = await supabase.rpc(API.RPC.NOTE_SECTIONS, wanted())
    return error ? fail(error.message) : data ?? []
  }

  const refresh = async () => {
    if (!userStore.user) return

    const run = ++latest
    const sections = store.tab === 'all' ? NOTE_SECTIONS : [store.tab]
    store.setLoading(true)

    const [totals, ...lists] = await Promise.all([loadTotals(), ...sections.map(loadFromStart)])
    if (run !== latest) return

    if (totals) store.setTotals(totals)
    sections.forEach((section, index) => {
      if (lists[index]) store.setList(section, lists[index])
    })
    store.setLoading(false)
  }

  const show = async (tab: NotesTab) => {
    store.setTab(tab)
    await refresh()
  }

  const loadMore = async () => {
    const section = store.tab
    if (section === 'all' || store.loading || !store.hasMore) return

    const run = ++latest
    store.setLoading(true)
    const next = await loadPage(section, NOTES_PAGE_SIZE, store.lists[section].length)
    if (run !== latest) return

    if (next) store.setList(section, [...store.lists[section], ...next])
    store.setLoading(false)
  }

  return { refresh, show, loadMore }
}
