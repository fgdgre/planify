export const dateToTimeStr = (date: Date): string => {
  const h = date.getHours().toString().padStart(2, '0')
  const m = date.getMinutes().toString().padStart(2, '0')
  return `${h}:${m}`
}

export const applyTime = (date: Date, timeStr: string): Date => {
  const [hours = 0, minutes = 0] = timeStr.split(':').map(Number)
  const next = new Date(date.getTime())
  next.setHours(hours, minutes, 0, 0)
  return next
}
