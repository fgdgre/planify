import type { EventTemplate } from '@features/event-templates'
import { isPriority, type EventPriority } from '@shared/lib/priority'
import { applyTime, dateToTimeStr } from './event-time'

export interface TemplateTarget {
  date: { start: Date | undefined; end: Date | undefined }
  all_day: boolean
  startTime: string
}

const USUAL_START = '09:00'
const REPEAT_MONTHS = 3

export const toDateField = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export const defaultRepeatUntil = (start: Date) => toDateField(new Date(start.getFullYear(), start.getMonth() + REPEAT_MONTHS, start.getDate()))

export const latestRepeatUntil = (start: Date) => toDateField(new Date(start.getFullYear() + 1, start.getMonth(), start.getDate()))

export const fillFromTemplate = (template: EventTemplate, form: TemplateTarget, keepsTime: boolean) => {
  const day = form.date.start ?? new Date()
  const startTime = keepsTime ? form.startTime : template.start_time ?? (form.all_day || !form.startTime ? USUAL_START : form.startTime)
  const start = template.all_day ? new Date(day.getFullYear(), day.getMonth(), day.getDate()) : applyTime(day, startTime)
  const end = template.all_day
    ? new Date(day.getFullYear(), day.getMonth(), day.getDate() + Math.max(1, Math.round(template.duration_minutes / 1440)) - 1)
    : new Date(start.getTime() + template.duration_minutes * 60_000)

  return {
    title: template.title,
    description: template.description ?? '',
    location: template.location ?? '',
    all_day: template.all_day,
    priority: (isPriority(template.priority) ? template.priority : '') as EventPriority | '',
    date: { start, end },
    startTime: dateToTimeStr(start),
    endTime: dateToTimeStr(end),
    repeat: template.recurrence_rule,
    repeatUntil: defaultRepeatUntil(start),
  }
}
