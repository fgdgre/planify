import type { Note } from '@shared/types/note'

export type NoteConflictAnswer = 'mine' | 'theirs' | 'cancel'

const conflict = ref<Note | null>(null)
let settle: ((answer: NoteConflictAnswer) => void) | null = null

export const useNoteConflict = () => {
  const answer = (value: NoteConflictAnswer) => {
    conflict.value = null
    settle?.(value)
    settle = null
  }

  const ask = (stored: Note) => {
    answer('cancel')
    conflict.value = stored

    return new Promise<NoteConflictAnswer>((resolve) => {
      settle = resolve
    })
  }

  return { conflict, ask, answer }
}
