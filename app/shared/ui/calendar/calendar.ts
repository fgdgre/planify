import { CalendarDate, type DateValue } from '@internationalized/date'
import { tv } from 'tailwind-variants'

export const WEEK_STARTS_ON = 1

export const toCalendarDate = (date?: Date): DateValue | undefined =>
  date ? new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate()) : undefined

export const toDate = (date?: DateValue): Date | undefined => (date ? new Date(date.year, date.month - 1, date.day) : undefined)

export const calendarNavigation = tv({
  base: 'inline-flex size-8 cursor-pointer items-center justify-center rounded-md bg-transparent text-foreground transition-colors hover:bg-foreground/10 pointer-coarse:size-10',
})

export const calendarHeading = tv({ base: 'text-[15px] font-medium text-foreground' })

export const calendarWeekDay = tv({ base: 'rounded-md text-xs text-foreground' })

export const calendarDay = tv({
  base: 'relative flex size-8 cursor-pointer items-center justify-center rounded-md text-sm font-normal whitespace-nowrap text-foreground outline-none transition-colors hover:bg-foreground/10 focus-visible:ring-1 focus-visible:ring-ring pointer-coarse:size-10 data-[disabled]:pointer-events-none data-[disabled]:text-foreground/30 data-[outside-view]:text-foreground/30 data-[unavailable]:pointer-events-none data-[unavailable]:text-foreground/30 data-[unavailable]:line-through before:absolute before:top-[5px] before:hidden before:size-1 before:rounded-full before:bg-[#18181b] data-[today]:before:block',
  variants: {
    range: {
      true: 'data-[highlighted]:bg-primary/25 data-[selected]:bg-primary/25 data-[selection-start]:bg-primary data-[selection-start]:text-[#18181b] data-[selection-end]:bg-primary data-[selection-end]:text-[#18181b]',
      false: 'data-[selected]:bg-primary data-[selected]:text-[#18181b]',
    },
  },
  defaultVariants: { range: false },
})
