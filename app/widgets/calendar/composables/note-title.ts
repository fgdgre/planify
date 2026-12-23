import type { Ref } from 'vue'

type NoteTitleForm = {
  title: string
  date: { start: Date | undefined }
  showNoteForm: boolean
  noteId: string
  noteTitle: string
}

export const noteTitleFor = (eventTitle: string, start: Date | undefined) => {
  const name = eventTitle.trim()
  if (!name) return ''

  const day = start?.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return day ? `Notes for ${name} (${day})` : `Notes for ${name}`
}

export const useSuggestedNoteTitle = (form: Ref<NoteTitleForm>) => {
  const suggestedTitle = computed(() => noteTitleFor(form.value.title, form.value.date.start))

  watch(suggestedTitle, (next, previous) => {
    const { showNoteForm, noteId, noteTitle } = form.value
    if (showNoteForm && !noteId && noteTitle === previous) form.value.noteTitle = next
  })

  return suggestedTitle
}
