import { eventFormSchema, type EventFormValues } from '../schemas/event-form'
import { applyTime, dateToTimeStr } from './event-time'

export const eventFormErrors = ({ title, date, all_day, startTime, endTime }: EventFormValues): Record<string, string> => {
  const result = eventFormSchema.safeParse({ title, date: { start: date.start, end: date.end }, all_day, startTime, endTime })
  if (result.success) return {}

  const errors: Record<string, string> = {}
  for (const { path, message } of result.error.issues) errors[String(path[0])] ??= message
  return errors
}

export const moveEndWithStart = (form: EventFormValues, previousStartTime: string) => {
  const { start, end } = form.date
  if (!start || !end || !previousStartTime || !form.startTime || !form.endTime) return null

  const length = applyTime(end, form.endTime).getTime() - applyTime(start, previousStartTime).getTime()
  if (length <= 0) return null

  const nextEnd = new Date(applyTime(start, form.startTime).getTime() + length)
  return { endTime: dateToTimeStr(nextEnd), end: new Date(nextEnd.getFullYear(), nextEnd.getMonth(), nextEnd.getDate()) }
}
