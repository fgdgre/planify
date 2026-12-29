export interface ConflictSide {
  id: string
  ical_uid?: string | null
  recurring_event_id?: string | null
}

export const conflictKeyOf = ({ id, ical_uid: shared, recurring_event_id: series }: ConflictSide) => shared ?? series ?? id

export const pairKeyOf = (one: string, two: string) => [one, two].sort().join('\n')
