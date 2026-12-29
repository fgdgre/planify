import { describe, expect, it } from 'vitest'
import { REPEATING_EVENT_LABEL, describeRecurrence, MAX_REPEAT_DATES, repeatDates, repeatOf, ruleOf } from '@shared/lib/recurrence'

describe('describeRecurrence', () => {
  it.each([
    ['RRULE:FREQ=DAILY', 'Repeats daily'],
    ['RRULE:FREQ=DAILY;INTERVAL=3', 'Repeats every 3 days'],
    ['RRULE:FREQ=WEEKLY', 'Repeats weekly'],
    ['RRULE:FREQ=WEEKLY;BYDAY=WE,MO', 'Repeats weekly on Mon, Wed'],
    ['RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', 'Repeats every weekday'],
    ['RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=FR', 'Repeats every 2 weeks on Fri'],
    ['RRULE:FREQ=WEEKLY;WKST=SU;UNTIL=20270101T000000Z;BYDAY=TU', 'Repeats weekly on Tue'],
    ['RRULE:FREQ=MONTHLY;BYMONTHDAY=15', 'Repeats monthly'],
    ['RRULE:FREQ=MONTHLY;INTERVAL=6', 'Repeats every 6 months'],
    ['RRULE:FREQ=YEARLY', 'Repeats yearly'],
    ['rrule:freq=daily', 'Repeats daily'],
    ['FREQ=WEEKLY;BYDAY=SA,SU', 'Repeats weekly on Sat, Sun'],
  ])('reads %s as "%s"', (rule, label) => {
    expect(describeRecurrence(rule)).toBe(label)
  })

  it.each([
    [null],
    [undefined],
    [''],
    ['RRULE:FREQ=HOURLY'],
    ['RRULE:INTERVAL=2'],
    ['RRULE:FREQ=DAILY;INTERVAL=0'],
    ['RRULE:FREQ=DAILY;INTERVAL=abc'],
    ['not a rule'],
  ])('falls back to a plain label for %s', (rule) => {
    expect(describeRecurrence(rule)).toBe(REPEATING_EVENT_LABEL)
  })

  it('ignores weekday values it does not know', () => {
    expect(describeRecurrence('RRULE:FREQ=WEEKLY;BYDAY=XX,MO')).toBe('Repeats weekly on Mon')
    expect(describeRecurrence('RRULE:FREQ=WEEKLY;BYDAY=XX')).toBe('Repeats weekly')
  })
})

const at = (month: number, day: number, hour = 10) => new Date(2027, month - 1, day, hour)
const starts = (rule: string, from: Date, until: Date) =>
  repeatDates({ start: from, end: new Date(from.getTime() + 3_600_000) }, rule, until).map(({ start }) => `${start.getMonth() + 1}-${start.getDate()} ${start.getHours()}`)

describe('dates of a repeating event', () => {
  it('writes and reads a rule', () => {
    const rule = ruleOf({ frequency: 'WEEKLY', interval: 2, days: ['WE', 'MO'] })
    expect(rule).toBe('RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE')
    expect(repeatOf(rule)).toEqual({ frequency: 'WEEKLY', interval: 2, days: ['MO', 'WE'] })
    expect(ruleOf({ frequency: 'DAILY', interval: 1, days: ['MO'] })).toBe('RRULE:FREQ=DAILY')
    expect(repeatOf('RRULE:FREQ=HOURLY')).toBeNull()
    expect(repeatOf(null)).toBeNull()
  })

  it('repeats every day until the last day, that one included', () => {
    expect(starts('RRULE:FREQ=DAILY', at(1, 30), at(2, 1, 0))).toEqual(['1-30 10', '1-31 10', '2-1 10'])
    expect(starts('RRULE:FREQ=DAILY;INTERVAL=3', at(1, 1), at(1, 8))).toEqual(['1-1 10', '1-4 10', '1-7 10'])
  })

  it('takes the chosen days, and starts with the first of them', () => {
    expect(starts('RRULE:FREQ=WEEKLY;BYDAY=MO,WE', at(1, 5), at(1, 13))).toEqual(['1-6 10', '1-11 10', '1-13 10'])
    expect(starts('RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE', at(1, 4), at(1, 20))).toEqual(['1-4 10', '1-6 10', '1-18 10', '1-20 10'])
    expect(starts('RRULE:FREQ=WEEKLY', at(1, 5), at(1, 19))).toEqual(['1-5 10', '1-12 10', '1-19 10'])
  })

  it('uses the last day of a month that is too short', () => {
    expect(starts('RRULE:FREQ=MONTHLY', at(1, 31), at(4, 30))).toEqual(['1-31 10', '2-28 10', '3-31 10', '4-30 10'])
  })

  it('keeps the time on the clock when summer time begins', () => {
    const [first, last] = repeatDates({ start: at(3, 27), end: at(3, 27, 12) }, 'RRULE:FREQ=WEEKLY', at(4, 3))
    expect([first!.start.getHours(), last!.start.getHours(), last!.end.getHours()]).toEqual([10, 10, 12])
  })

  it('keeps events that end on another day', () => {
    const [, second] = repeatDates({ start: at(1, 4, 23), end: at(1, 5, 2) }, 'RRULE:FREQ=DAILY', at(1, 5))
    expect([second!.start.getDate(), second!.end.getDate(), second!.end.getHours()]).toEqual([5, 6, 2])
  })

  it('stops one after the limit, so the form can say it is too much', () => {
    expect(starts('RRULE:FREQ=DAILY', at(1, 1), new Date(2030, 0, 1))).toHaveLength(MAX_REPEAT_DATES + 1)
    expect(starts('not a rule', at(1, 1), at(2, 1))).toEqual(['1-1 10'])
  })

  it('repeats every year, and uses 28 February when there is no 29th', () => {
    const rule = ruleOf({ frequency: 'YEARLY', interval: 1, days: [] })
    expect(repeatOf(rule)).toMatchObject({ frequency: 'YEARLY', interval: 1 })
    const dates = repeatDates({ start: new Date(2028, 1, 29, 10), end: new Date(2028, 1, 29, 11) }, rule, new Date(2032, 1, 29))
    expect(dates.map(({ start }) => `${start.getFullYear()}-${start.getMonth() + 1}-${start.getDate()}`)).toEqual(['2028-2-29', '2029-2-28', '2030-2-28', '2031-2-28', '2032-2-29'])
  })
})
