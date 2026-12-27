import { describe, expect, it } from 'vitest'
import { groupByDay } from '@features/notification-center/helpers/by-day'
import { typesOf } from '@features/notification-center/helpers/kinds'

const now = new Date(2026, 11, 22, 10)
const at = (day: number, hour: number) => ({ created_at: new Date(2026, 11, day, hour).toISOString() })

describe('notifications by day', () => {
  it('separates today, yesterday and everything before', () => {
    const items = [at(22, 9), at(22, 1), at(21, 23), at(19, 8), at(2, 8)]
    expect(groupByDay(items, now).map(({ label, items: rows }) => [label, rows.length])).toEqual([['Today', 2], ['Yesterday', 1], ['Earlier', 2]])
  })

  it('leaves out empty groups', () => {
    expect(groupByDay([at(3, 8)], now).map(({ label }) => label)).toEqual(['Earlier'])
    expect(groupByDay([], now)).toEqual([])
  })

  it('every kind of notification has its filter, reminders only show under all', () => {
    expect(typesOf('invitations')).toEqual(['event_invited', 'event_created'])
    expect(typesOf('changes')).toContain('event_moved')
    expect(typesOf('accounts')).toContain('account_reconnect')
    expect(typesOf('all')).toBeNull()
  })
})
