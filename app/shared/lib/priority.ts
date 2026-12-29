export const PRIORITIES = ['high', 'normal', 'low'] as const

export type EventPriority = (typeof PRIORITIES)[number]

export const DEFAULT_PRIORITY: EventPriority = 'normal'

export const PRIORITY_ICONS: Partial<Record<EventPriority, string>> = { high: 'lucide:chevrons-up', low: 'lucide:chevrons-down' }

export const PRIORITY_ITEMS: { value: EventPriority; label: string; icon?: string }[] = [
  { value: 'high', label: 'High', icon: PRIORITY_ICONS.high },
  { value: 'normal', label: 'Normal', icon: 'lucide:minus' },
  { value: 'low', label: 'Low', icon: PRIORITY_ICONS.low },
]

export const isPriority = (value: unknown): value is EventPriority => PRIORITIES.includes(value as EventPriority)

export const priorityLabel = (priority: EventPriority) => `${PRIORITY_ITEMS.find(({ value }) => value === priority)!.label} priority`
