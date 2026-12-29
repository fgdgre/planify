import type { EventTemplate } from '@features/event-templates'
import { isPriority, type EventPriority } from '@shared/lib/priority'
import { repeatOf } from '@shared/lib/recurrence'
import { applyTime, dateToTimeStr } from './event-time'

export interface TemplateTarget {
  date: { start: Date | undefined; end: Date | undefined }
  all_day: boolean
  startTime: string
}

const USUAL_START = '09:00'
const REPEAT_MONTHS = 3
const YEARLY_REPEAT_YEARS = 5
const YEARLY_LONGEST_YEARS = 10

export const toDateField = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export const isYearly = (rule: string | null | undefined) => repeatOf(rule)?.frequency === 'YEARLY'

export const defaultRepeatUntil = (start: Date, rule?: string | null) =>
  toDateField(
    isYearly(rule)
      ? new Date(start.getFullYear() + YEARLY_REPEAT_YEARS, start.getMonth(), start.getDate())
      : new Date(start.getFullYear(), start.getMonth() + REPEAT_MONTHS, start.getDate()),
  )

export const longestRepeatYears = (rule: string | null) => (isYearly(rule) ? YEARLY_LONGEST_YEARS : 1)

export const latestRepeatUntil = (start: Date, rule: string | null) => toDateField(new Date(start.getFullYear() + longestRepeatYears(rule), start.getMonth(), start.getDate()))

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
    repeatUntil: defaultRepeatUntil(start, template.recurrence_rule),
  }
}
