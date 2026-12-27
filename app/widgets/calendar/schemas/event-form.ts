import { z } from 'zod'
import { applyTime } from '../helpers/event-time'

const TIME = /^\d{2}:\d{2}$/
const END_BEFORE_START = 'The end must be after the start'

const hasTimes = (value: { startTime: string; endTime: string }) => TIME.test(value.startTime) && TIME.test(value.endTime)

export const eventFormSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required'),
    date: z.object({ start: z.date().optional(), end: z.date().optional() }),
    all_day: z.boolean(),
    startTime: z.string(),
    endTime: z.string(),
  })
  .superRefine((value, context) => {
    const { start, end } = value.date
    const refuse = (field: 'date' | 'time', message: string) => context.addIssue({ code: 'custom', path: [field], message })

    if (!value.all_day && !hasTimes(value)) refuse('time', 'Choose a start and an end time')
    if (!start || !end) return refuse('date', 'Start and end dates are required')
    if (value.all_day) return end < start ? refuse('date', END_BEFORE_START) : undefined
    if (hasTimes(value) && applyTime(end, value.endTime) <= applyTime(start, value.startTime)) refuse('time', END_BEFORE_START)
  })

export type EventFormValues = z.input<typeof eventFormSchema>
