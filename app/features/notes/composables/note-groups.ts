import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import { useToast } from '@shared/lib/toast'
import { useUserStore } from '@entities/user'
import { NOTE_SECTIONS, NOTES_PAGE_SIZE, notesPreviewSize, useNotesStore } from '../stores/notes'
import type { NoteSection } from '../stores/notes'

const LARGEST_PAGE = 100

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
    const wantedRows = Math.max(notesPreviewSize(), store.lists[section].length)
    const starts = Array.from({ length: Math.ceil(wantedRows / LARGEST_PAGE) }, (_, page) => page * LARGEST_PAGE)
    const pages = await Promise.all(starts.map((start) => loadPage(section, Math.min(LARGEST_PAGE, wantedRows - start), start)))
    return pages.some((page) => !page) ? null : pages.flatMap((page) => page!)
  }

  const loadTotals = async () => {
    const { data, error } = await supabase.rpc(API.RPC.NOTE_SECTIONS, wanted())
    return error ? fail(error.message) : data ?? []
  }

  const refresh = async () => {
    if (!userStore.user) return

    const run = ++latest
    store.setLoading(true)

    const [totals, ...lists] = await Promise.all([loadTotals(), ...NOTE_SECTIONS.map(loadFromStart)])
    if (run !== latest) return

    if (totals) store.setTotals(totals)
    NOTE_SECTIONS.forEach((section, index) => {
      if (lists[index]) store.setList(section, lists[index])
    })
    store.setLoading(false)
  }

  const loadMore = async (section: NoteSection) => {
    if (store.loading || store.lists[section].length >= store.totals[section]) return

    const run = ++latest
    store.setLoading(true)
    const next = await loadPage(section, NOTES_PAGE_SIZE, store.lists[section].length)
    if (run !== latest) return

    if (next) store.setList(section, [...store.lists[section], ...next])
    store.setLoading(false)
  }

  return { refresh, loadMore }
}
