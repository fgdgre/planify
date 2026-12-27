import { describe, expect, it } from 'vitest'
import { groupByDay } from '@features/notification-center/helpers/by-day'
import { NOTIFICATION_PREFERENCE_KEYS, NOTIFICATION_TYPES } from '@entities/notification/constants/types'
import { notificationLook } from '@features/notification-center/helpers/look'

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

  it('every kind that can be turned off has a name, a group and its own look', () => {
    expect(NOTIFICATION_TYPES.map(({ key }) => key)).toEqual([...NOTIFICATION_PREFERENCE_KEYS])
    const looks = NOTIFICATION_TYPES.map(({ key }) => notificationLook({ type: key }))

    expect(new Set(looks.map(({ label }) => label)).size).toBe(NOTIFICATION_TYPES.length)
    expect(looks.every(({ icon }) => icon !== 'lucide:bell')).toBe(true)
  })
})
