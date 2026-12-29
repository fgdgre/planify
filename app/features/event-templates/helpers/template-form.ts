import type { Database } from '@shared/api/supabase/types/database'
import { isPriority, type EventPriority } from '@shared/lib/priority'
import { timeOf as clockTime } from '@shared/lib/clock'
import { firstDayOf, lastDayOf, dayToDate, endOf, startOf, type CalendarEventDisplay } from '@entities/calendar'

type Tables = Database['public']['Tables']['event_templates']
export type EventTemplate = Tables['Row']
export type TemplateNote = 'none' | 'new' | 'linked'

export interface TemplateForm {
  id: string | null
  name: string
  title: string
  description: string
  location: string
  allDay: boolean
  startTime: string
  minutes: number
  repeat: string | null
  priority: EventPriority | ''
  note: TemplateNote
  noteId: string | null
  noteTitle: string
  noteContent: string
}

const MINUTE = 60_000
const DAY = 1440
const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240]
const DAYS = [1, 2, 3, 4, 5, 6, 7].map((days) => days * DAY)

export const emptyTemplate = (): TemplateForm => ({
  id: null,
  name: '',
  title: '',
  description: '',
  location: '',
  allDay: false,
  startTime: '',
  minutes: 60,
  repeat: null,
  priority: '',
  note: 'none',
  noteId: null,
  noteTitle: '',
  noteContent: '',
})

export const lengthLabel = (minutes: number) => {
  if (minutes % DAY === 0) return minutes === DAY ? '1 day' : `${minutes / DAY} days`
  if (minutes < 60) return `${minutes} min`

  const hours = Math.floor(minutes / 60)
  return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`
}

export const lengthItems = (allDay: boolean, current: number) =>
  [...new Set([...(allDay ? DAYS : LENGTHS), current])].sort((one, two) => one - two).map((minutes) => ({ value: String(minutes), label: lengthLabel(minutes) }))

export const templateTime = ({ allDay, minutes, startTime }: Pick<TemplateForm, 'allDay' | 'minutes' | 'startTime'>) =>
  [lengthLabel(minutes), !allDay && startTime && `usually at ${clockTime(new Date(`2026-01-01T${startTime}`))}`].filter(Boolean).join(', ')

const plainText = (text: string) => {
  if (!/<[a-z][^>]*>/i.test(text)) return text

  const page = new DOMParser().parseFromString(text.replace(/<br\s*\/?>|<\/(?:p|li|div)>/gi, '\n'), 'text/html')
  return (page.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim()
}

const timeOf = (date: Date) => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`

export const templateFromEvent = (event: CalendarEventDisplay): TemplateForm => {
  const days = Math.round((dayToDate(lastDayOf(event)).getTime() - dayToDate(firstDayOf(event)).getTime()) / (DAY * MINUTE)) + 1
  const minutes = event.all_day ? days * DAY : Math.round((endOf(event).getTime() - startOf(event).getTime()) / MINUTE)

  return {
    ...emptyTemplate(),
    name: event.title.slice(0, 100),
    title: event.title,
    description: plainText(event.description ?? ''),
    location: event.location ?? '',
    allDay: event.all_day,
    startTime: event.all_day ? '' : timeOf(startOf(event)),
    minutes: Math.min(Math.max(minutes, 1), 31 * DAY),
    repeat: event.recurrence_rule ?? null,
    priority: event.priority ?? '',
  }
}

export const formOf = (template: EventTemplate): TemplateForm => ({
  id: template.id,
  name: template.name,
  title: template.title,
  description: template.description ?? '',
  location: template.location ?? '',
  allDay: template.all_day,
  startTime: template.start_time ?? '',
  minutes: template.duration_minutes,
  repeat: template.recurrence_rule,
  priority: isPriority(template.priority) ? template.priority : '',
  note: template.note_id ? 'linked' : template.note_title || template.note_content ? 'new' : 'none',
  noteId: template.note_id,
  noteTitle: template.note_title ?? '',
  noteContent: template.note_content ?? '',
})

export const templateErrors = (form: TemplateForm): Record<string, string> => ({
  ...(!form.name.trim() && { name: 'Name is required' }),
  ...(!form.title.trim() && { title: 'Title is required' }),
  ...(form.note === 'linked' && !form.noteId && { note: 'Choose a note' }),
})

export const rowOf = (form: TemplateForm): Omit<Tables['Insert'], 'id' | 'user_id'> => ({
  name: form.name.trim(),
  title: form.title.trim(),
  description: form.description.trim() || null,
  location: form.location.trim() || null,
  all_day: form.allDay,
  start_time: form.allDay ? null : form.startTime || null,
  duration_minutes: form.minutes,
  recurrence_rule: form.repeat,
  priority: form.priority || null,
  note_id: form.note === 'linked' ? form.noteId : null,
  note_title: form.note === 'new' ? form.noteTitle.trim() || null : null,
  note_content: form.note === 'new' ? form.noteContent || null : null,
})
