export const INTERNAL_SOURCE_ID = 'internal'

type SourceFields =
  | { is_internal: boolean; google_account_id: string | null }
  | { source: 'internal' | 'google'; sourceAccountId?: string }

export const sourceIdOf = (event: SourceFields): string => {
  if ('is_internal' in event) {
    return event.is_internal ? INTERNAL_SOURCE_ID : event.google_account_id ?? ''
  }

  return event.source === 'internal' ? INTERNAL_SOURCE_ID : event.sourceAccountId ?? ''
}

export const isEventVisible = (event: SourceFields, hiddenSources: string[]): boolean => {
  return !hiddenSources.includes(sourceIdOf(event))
}
