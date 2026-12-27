import type { NoteCard } from '@shared/types/note'

const month = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })

export const groupByMonth = (notes: NoteCard[]) => {
  const groups = new Map<string, NoteCard[]>()

  for (const note of notes) {
    const label = month.format(new Date(note.event_start_at ?? note.updated_at))
    groups.set(label, [...(groups.get(label) ?? []), note])
  }

  return [...groups].map(([label, items]) => ({ label, items }))
}
