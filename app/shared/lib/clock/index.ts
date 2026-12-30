import { ref } from 'vue'

export const CLOCK_FORMATS = ['24h', '12h'] as const
export type ClockFormat = (typeof CLOCK_FORMATS)[number]

export const deviceClock = (locale?: string): ClockFormat =>
  new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12 ? '12h' : '24h'

const chosen = ref<ClockFormat>()

export const setClock = (format: ClockFormat | undefined) => {
  chosen.value = format
}

export const currentClock = (): ClockFormat => chosen.value ?? deviceClock()

export const clockOptions = (format = currentClock()): Intl.DateTimeFormatOptions =>
  format === '12h' ? { hour: 'numeric', minute: '2-digit', hourCycle: 'h12' } : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }

const pad = (value: number) => String(value).padStart(2, '0')

export const timeOf = (date: Date) => {
  const hours = date.getHours()
  const minutes = pad(date.getMinutes())

  return currentClock() === '12h' ? `${hours % 12 || 12}:${minutes} ${hours < 12 ? 'AM' : 'PM'}` : `${pad(hours)}:${minutes}`
}

export const timesOf = (from: Date, to: Date) => `${timeOf(from)}–${timeOf(to)}`

const MINUTE = 60_000

export const countdown = (to: Date, now: Date) => {
  const minutes = Math.max(1, Math.ceil((to.getTime() - now.getTime()) / MINUTE))
  const hours = Math.floor(minutes / 60)

  return [hours ? `${hours} h` : '', minutes % 60 ? `${minutes % 60} min` : ''].filter(Boolean).join(' ')
}

export const nextQuarter = (time: number) => Math.ceil(time / (15 * MINUTE)) * 15 * MINUTE
