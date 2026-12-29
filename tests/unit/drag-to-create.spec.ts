import { describe, expect, it } from 'vitest'
import { draggedPeriod, minutesAt } from '../../app/widgets/calendar/helpers/drag-time'
import { nextHalfHour, withDay, withEndTime } from '../../app/widgets/calendar/helpers/event-time'

const column = { top: 100, height: 1440 }
const clock = (date: Date) => `${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`

describe('dragging a new event', () => {
  it('finds the time under the mouse in quarters of an hour', () => {
    expect(minutesAt(100 + 607, column)).toBe(600)
    expect(minutesAt(100 + 609, column)).toBe(615)
    expect(minutesAt(0, column)).toBe(0)
    expect(minutesAt(5000, column)).toBe(1440)
  })

  it('works in both directions and is never shorter than a quarter', () => {
    const period = (from: number, to: number) => draggedPeriod('2026-12-29', from, to)
    expect([clock(period(600, 690).start), clock(period(600, 690).end)]).toEqual(['29 10:00', '29 11:30'])
    expect([clock(period(690, 600).start), clock(period(690, 600).end)]).toEqual(['29 10:00', '29 11:30'])
    expect([clock(period(600, 600).start), clock(period(600, 600).end)]).toEqual(['29 10:00', '29 10:15'])
    expect([clock(period(1440, 1440).start), clock(period(1440, 1440).end)]).toEqual(['29 23:45', '30 0:00'])
  })
})

describe('date and time of the form', () => {
  const date = (from: number, to: number) => ({ start: new Date(2026, 11, from), end: new Date(2026, 11, to) })
  const days = ({ start, end }: { start?: Date; end?: Date }) => [start!.getDate(), end!.getDate()]

  it('another first day moves the last one along', () => {
    expect(days(withDay(date(29, 29), 'start', new Date(2026, 11, 22)))).toEqual([22, 22])
    expect(days(withDay(date(21, 23), 'start', new Date(2026, 11, 10)))).toEqual([10, 12])
    expect(days(withDay(date(21, 23), 'end', new Date(2026, 11, 28)))).toEqual([21, 28])
    expect(days(withDay(date(21, 23), 'end', new Date(2026, 11, 20)))).toEqual([20, 20])
  })

  it('an end before the start means the next day, and back', () => {
    expect(days(withEndTime(date(29, 29), '22:00', '01:00'))).toEqual([29, 30])
    expect(days(withEndTime(date(29, 30), '22:00', '23:00'))).toEqual([29, 29])
    expect(days(withEndTime(date(20, 25), '10:00', '11:00'))).toEqual([20, 25])
  })

  it('a new event without a chosen time starts at the next half hour of the same day', () => {
    const next = (hour: number, minute: number) => clock(nextHalfHour(new Date(2026, 11, 29, hour, minute, 20)))
    expect([next(10, 9), next(10, 30), next(10, 31), next(23, 45)]).toEqual(['29 10:30', '29 11:00', '29 11:00', '29 23:30'])
  })
})
