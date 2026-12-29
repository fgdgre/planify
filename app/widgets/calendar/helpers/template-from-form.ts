import { emptyTemplate, type TemplateForm } from '@features/event-templates'
import type { EventPriority } from '@shared/lib/priority'
import { noteTitleFor } from '../composables/note-title'
import { applyTime } from './event-time'
import type { TemplateTarget } from './template'

interface HalfWritten extends TemplateTarget {
  title: string
  description: string
  location: string
  endTime: string
  priority: EventPriority | ''
  repeat: string | null
  showNoteForm: boolean
  noteId: string
  noteTitle: string
  noteContent: string
}

const MINUTE = 60_000
const DAY = 1440

const lengthOf = ({ date: { start, end }, all_day: allDay, startTime, endTime }: HalfWritten) => {
  if (!start || !end) return allDay ? DAY : 60
  if (allDay) return (Math.round((Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) - Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) / (DAY * MINUTE)) + 1) * DAY

  const minutes = Math.round((applyTime(end, endTime).getTime() - applyTime(start, startTime).getTime()) / MINUTE)
  return minutes > 0 ? Math.min(minutes, 31 * DAY) : 60
}

const noteOf = (form: HalfWritten): Partial<TemplateForm> => {
  if (!form.showNoteForm) return {}
  if (form.noteId) return { note: 'linked', noteId: form.noteId }

  const isMadeUp = form.noteTitle === noteTitleFor(form.title, form.date.start)
  return { note: 'new', noteTitle: isMadeUp ? '' : form.noteTitle, noteContent: form.noteContent }
}

export const templateFromForm = (form: HalfWritten): TemplateForm => ({
  ...emptyTemplate(),
  name: form.title.trim().slice(0, 100),
  title: form.title,
  description: form.description,
  location: form.location,
  allDay: form.all_day,
  minutes: lengthOf(form),
  repeat: form.repeat,
  priority: form.priority,
  ...noteOf(form),
})
