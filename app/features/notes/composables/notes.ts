import { useDb } from '@shared/api/supabase'
// types
import type { TablesInsert, TablesUpdate } from '@shared/api/supabase/types/database'
// stores
import { useNotesStore } from '../stores/notes'
// hooks
import { useToast } from "@shared/lib/toast";
// validation
import { noteSchema, noteInsertSchema, noteUpdateSchema } from "@features/notes/schemas/note";
import { useUserStore } from "@entities/user";
import { API } from '@shared/constants/api'
import type { Note } from '@shared/types/note'
import { useNoteConflict } from './note-conflict'

type UpdateNoteOptions = { silent?: boolean; basedOn?: string }

export const useNotes = () => {
  const notesStore = useNotesStore()
  const userStore = useUserStore()
  const { user } = storeToRefs(userStore)

  const supabase = useDb()

  const userId = computed(() => user.value?.id)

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

    notesStore.noteChanged()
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

    notesStore.noteChanged()
    return true
  }

  const setNoteEvents = async (noteId: string, previousIds: string[], nextIds: string[]) => {
    const added = nextIds.filter((id) => !previousIds.includes(id))
    const removed = previousIds.filter((id) => !nextIds.includes(id))

    if (!(await linkNoteToEvents(noteId, added))) return null
    if (!(await unlinkNoteFromEvents(noteId, removed))) return null

    return { added, removed }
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

    const { data, error } = await supabase
      .from(API.TABLES.NOTES)
      .insert(parsed.data)
      .select()
      .single()

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return
    }

    notesStore.noteChanged()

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

    notesStore.noteChanged()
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

    const update = supabase
      .from(API.TABLES.NOTES)
      .update(parsed.data)
      .eq('id', id)
      .eq('user_id', userId.value)
    const { data, error } = options.basedOn
      ? await update.eq('updated_at', options.basedOn).select().maybeSingle()
      : await update.select().single()

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return null
    }

    if (!data) return resolveConflict(id, payload, options)

    notesStore.noteChanged()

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

    const { error } = await supabase
      .from(API.TABLES.NOTES)
      .delete()
      .eq('id', id)
      .eq('user_id', userId.value)

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return false
    }

    notesStore.noteChanged()
    if (!silent) useToast().showSuccessToast({ title: 'Success', description: 'Note deleted successfully' })
    return true
  }

  return {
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
