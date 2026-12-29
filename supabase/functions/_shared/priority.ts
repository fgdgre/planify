const NAMES: Record<string, { icon: string; name: string }> = {
  high: { icon: '❗', name: 'High priority' },
  low: { icon: '🔽', name: 'Low priority' },
}

export const priorityName = (priority?: string | null) => NAMES[priority ?? '']?.name ?? null

export const priorityLine = (priority?: string | null) => {
  const known = NAMES[priority ?? '']
  return known ? `${known.icon} ${known.name}` : ''
}
