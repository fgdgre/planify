const DAY_MINUTES = 1440
const STEP = 15

export const minutesAt = (y: number, { top, height }: { top: number; height: number }) => {
  const minutes = Math.round((((y - top) / height) * DAY_MINUTES) / STEP) * STEP
  return Math.min(DAY_MINUTES, Math.max(0, minutes))
}

export const draggedPeriod = (day: string, from: number, to: number) => {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  const first = Math.min(from, to, DAY_MINUTES - STEP)
  const last = Math.max(from, to, first + STEP)

  return { start: new Date(year, month - 1, date, 0, first), end: new Date(year, month - 1, date, 0, last) }
}
