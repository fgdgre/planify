import { useDb } from '@shared/api/supabase'
// types
import type { TablesInsert, TablesUpdate } from '@shared/api/supabase/types/database'
// stores
import { NOTES_PAGE_SIZE, useNotesStore } from '../stores/notes'
// hooks
import { useToast } from "@shared/lib/toast";
// validation
import { noteSchema, notesResponseSchema, noteInsertSchema, noteUpdateSchema } from "@features/notes/schemas/note";
import { useUserStore } from "@entities/user";
import { API } from '@shared/constants/api'
import type { Note } from '@shared/types/note'
import { useNoteConflict } from './note-conflict'

const sanitizeSearchTerm = (raw: string) =>
  raw.replace(/[,()*%]/g, ' ').replace(/\s+/g, ' ').trim()

type UpdateNoteOptions = { silent?: boolean; basedOn?: string }

export const useNotes = () => {
  const notesStore = useNotesStore()
  const userStore = useUserStore()
  const { user } = storeToRefs(userStore)

  const supabase = useDb()

  const userId = computed(() => user.value?.id)

  const fetchLinkedNoteIds = async () => {
    const { data, error } = await supabase
      .from(API.TABLES.NOTE_EVENTS)
      .select('note_id')
      .eq('user_id', userId.value!)

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return null
    }

    return [...new Set((data ?? []).map((link) => link.note_id))]
  }

  const fetchNoteEventIds = async (noteId: string) => {
    const { data, error } = await supabase
      .from(API.TABLES.NOTE_EVENTS)
      .select('calendar_event_id')
      .eq('note_id', noteId)

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return null
    }

    return (data ?? []).map((link) => link.calendar_event_id)
  }

  const fetchNoteLinksForEvents = async (eventIds: string[]) => {
    if (!eventIds.length) return []

    const { data, error } = await supabase
      .from(API.TABLES.NOTE_EVENTS)
      .select('note_id, calendar_event_id')
      .in('calendar_event_id', eventIds)

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return null
    }

    return data ?? []
  }

  const linkNoteToEvents = async (noteId: string, eventIds: string[]) => {
    if (!eventIds.length) return true

    if (!userId.value) {
      useToast().showErrorToast({ title: 'Error', description: 'User not logged in' })
      return false
    }

    const { error } = await supabase
      .from(API.TABLES.NOTE_EVENTS)
      .upsert(
        eventIds.map((eventId) => ({ note_id: noteId, calendar_event_id: eventId, user_id: userId.value! })),
        { onConflict: 'note_id,calendar_event_id', ignoreDuplicates: true },
      )

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return false
    }

    return true
  }

  const unlinkNoteFromEvents = async (noteId: string, eventIds: string[]) => {
    if (!eventIds.length) return true

    const { error } = await supabase
      .from(API.TABLES.NOTE_EVENTS)
      .delete()
      .eq('note_id', noteId)
      .in('calendar_event_id', eventIds)

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return false
    }

    return true
  }

  const setNoteEvents = async (noteId: string, previousIds: string[], nextIds: string[]) => {
    const added = nextIds.filter((id) => !previousIds.includes(id))
    const removed = previousIds.filter((id) => !nextIds.includes(id))

    if (!(await linkNoteToEvents(noteId, added))) return null
    if (!(await unlinkNoteFromEvents(noteId, removed))) return null

    return { added, removed }
  }

  const fetchNotes = async ({ reset = false }: { reset?: boolean } = {}) => {
    if (!userId.value) {
      useToast().showErrorToast({ title: 'Error', description: 'User not logged in' })
      return
    }
    if (notesStore.loading) return
    if (!reset && !notesStore.hasMore && notesStore.notes.length > 0) return

    if (reset) notesStore.resetList()

    notesStore.setLoading(true)

    const page = notesStore.page
    const from = page * NOTES_PAGE_SIZE
    const to = from + NOTES_PAGE_SIZE - 1

    let query = supabase
      .from(API.TABLES.NOTES)
      .select('*', { count: 'exact' })
      .eq('user_id', userId.value)

    const term = sanitizeSearchTerm(notesStore.search)
    if (term) {
      query = query.or(`title.ilike.%${term}%,content_text.ilike.%${term}%`)
    }

    if (notesStore.filters.linked !== 'all') {
      const linkedIds = await fetchLinkedNoteIds()

      if (linkedIds === null) {
        notesStore.setLoading(false)
        return
      }

      if (notesStore.filters.linked === 'linked') {
        query = query.in('id', linkedIds)
      } else if (linkedIds.length) {
        query = query.not('id', 'in', `(${linkedIds.join(',')})`)
      }
    }

    if (notesStore.filters.dateFrom) {
      query = query.gte('created_at', notesStore.filters.dateFrom)
    }
    if (notesStore.filters.dateTo) {
      query = query.lte('created_at', notesStore.filters.dateTo)
    }

    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(from, to)

    notesStore.setLoading(false)

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return
    }

    const parsed = notesResponseSchema.safeParse(data ?? [])

    if (!parsed.success) {
      useToast().showErrorToast({ title: 'Error', description: 'Invalid notes response' })
      return
    }

    if (page === 0) {
      notesStore.setNotes(parsed.data)
    } else {
      notesStore.appendNotes(parsed.data)
    }
    notesStore.setTotal(count ?? parsed.data.length)
    notesStore.setPage(page + 1)
  }

  const loadMoreNotes = async () => {
    if (notesStore.loading || !notesStore.hasMore) return
    await fetchNotes()
  }

  const refreshNotes = async () => {
    await fetchNotes({ reset: true })
  }

  const fetchNoteById = async (id: string) => {
    if(!userId.value) {
      useToast().showErrorToast({ title: 'Error', description: 'User not logged in' })
      return null
    }

    const { data, error } = await supabase
      .from(API.TABLES.NOTES)
      .select('*')
      .eq('id', id)
      .eq('user_id', userId.value)
      .single()

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return null
    }

    const parsed = noteSchema.safeParse(data)

    if (!parsed.success) {
      useToast().showErrorToast({ title: 'Error', description: 'Invalid note response' })
      return null
    }

    return parsed.data
  }

  const createNote = async (payload: TablesInsert<'notes'>) => {
    const parsed = noteInsertSchema.safeParse(payload)

    if (!parsed.success) {
      useToast().showErrorToast({ title: 'Error', description: 'Invalid note data' })
      return
    }

    notesStore.setLoading(true)

    const { data, error } = await supabase
      .from(API.TABLES.NOTES)
      .insert(parsed.data)
      .select()
      .single()

    notesStore.setLoading(false)

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return
    }

    const parsedNote = noteSchema.safeParse(data)
    if (parsedNote.success) {
      notesStore.addNote(parsedNote.data)
    } else {
      await refreshNotes()
    }

    useToast().showSuccessToast({ title: 'Success', description: 'Note added successfully' })

    return data
  }

  const resolveConflict = async (id: string, payload: TablesUpdate<'notes'>, options: UpdateNoteOptions): Promise<Note | null> => {
    const stored = await fetchNoteById(id)

    if (!stored) return null

    const isSame = payload.title === stored.title && payload.content === stored.content
    const answer = isSame ? 'theirs' : await useNoteConflict().ask(stored)

    if (answer === 'cancel') return null
    if (answer === 'mine') return updateNote(id, payload, { ...options, basedOn: stored.updated_at })

    notesStore.updateNoteInList(stored)
    return stored
  }

  const updateNote = async (id: string, payload: TablesUpdate<'notes'>, options: UpdateNoteOptions = {}): Promise<Note | null> => {
    if(!userId.value) {
      useToast().showErrorToast({ title: 'Error', description: 'User not logged in' })
      return null
    }

    const parsed = noteUpdateSchema.safeParse(payload)

    if (!parsed.success) {
      useToast().showErrorToast({ title: 'Error', description: 'Invalid note data' })
      return null
    }

    notesStore.setLoading(true)

    const update = supabase
      .from(API.TABLES.NOTES)
      .update(parsed.data)
      .eq('id', id)
      .eq('user_id', userId.value)
    const { data, error } = options.basedOn
      ? await update.eq('updated_at', options.basedOn).select().maybeSingle()
      : await update.select().single()

    notesStore.setLoading(false)

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return null
    }

    if (!data) return resolveConflict(id, payload, options)

    const parsedNote = noteSchema.safeParse(data)
    if (parsedNote.success) {
      notesStore.updateNoteInList(parsedNote.data)
    }

    if (!options.silent) {
      useToast().showSuccessToast({ title: 'Success', description: 'Note updated successfully' })
    }

    return data
  }

  const deleteNote = async (id: string, { silent = false } = {}) => {
    if(!userId.value) {
      useToast().showErrorToast({ title: 'Error', description: 'User not logged in' })
      return false
    }

    notesStore.setLoading(true)

    const { error } = await supabase
      .from(API.TABLES.NOTES)
      .delete()
      .eq('id', id)
      .eq('user_id', userId.value)

    notesStore.setLoading(false)

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return false
    }

    notesStore.removeNote(id)
    if (!silent) useToast().showSuccessToast({ title: 'Success', description: 'Note deleted successfully' })
    return true
  }

  return {
    fetchNotes,
    loadMoreNotes,
    refreshNotes,
    fetchNoteById,
    createNote,
    updateNote,
    deleteNote,
    fetchNoteEventIds,
    fetchNoteLinksForEvents,
    linkNoteToEvents,
    unlinkNoteFromEvents,
    setNoteEvents,
  }
}
