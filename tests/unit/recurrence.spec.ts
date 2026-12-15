import { describe, expect, it } from 'vitest'
import { REPEATING_EVENT_LABEL, describeRecurrence } from '@shared/lib/recurrence'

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
