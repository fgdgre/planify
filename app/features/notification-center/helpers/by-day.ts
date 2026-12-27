const startOfDay = (now: Date, shift = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + shift).getTime()

export const groupByDay = <T extends { created_at: string }>(items: T[], now: Date) => {
  const today = startOfDay(now)
  const yesterday = startOfDay(now, -1)
  const groups = [
    { label: 'Today', holds: (at: number) => at >= today },
    { label: 'Yesterday', holds: (at: number) => at >= yesterday && at < today },
    { label: 'Earlier', holds: (at: number) => at < yesterday },
  ]

  return groups
    .map(({ label, holds }) => ({ label, items: items.filter((item) => holds(Date.parse(item.created_at))) }))
    .filter((group) => group.items.length)
}
