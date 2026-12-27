import { describe, it, expect } from 'vitest'
import {
  INTERNAL_SOURCE_ID,
  sourceIdOf,
  isEventVisible,
} from '@entities/calendar/helpers/filters'

const displayGoogle = { source: 'google', sourceAccountId: 'acc-1', title: 'Standup' } as const
const displayInternal = { source: 'internal', sourceAccountId: 'internal_u1', title: 'Gym' } as const
const rowGoogle = { is_internal: false, google_account_id: 'acc-2', title: 'Review' }
const rowInternal = { is_internal: true, google_account_id: null, title: 'Note to self' }

describe('sourceIdOf', () => {
  it('returns the account id for google events', () => {
    expect(sourceIdOf(displayGoogle)).toBe('acc-1')
    expect(sourceIdOf(rowGoogle)).toBe('acc-2')
  })

  it('returns "internal" for own events', () => {
    expect(sourceIdOf(displayInternal)).toBe(INTERNAL_SOURCE_ID)
    expect(sourceIdOf(rowInternal)).toBe(INTERNAL_SOURCE_ID)
  })
})

describe('isEventVisible', () => {
  it('shows everything when nothing is hidden', () => {
    expect(isEventVisible(displayGoogle, [])).toBe(true)
  })

  it('hides events of a hidden source only', () => {
    expect(isEventVisible(displayGoogle, ['acc-1'])).toBe(false)
    expect(isEventVisible(rowGoogle, ['acc-1'])).toBe(true)
    expect(isEventVisible(rowInternal, ['internal'])).toBe(false)
  })
})
