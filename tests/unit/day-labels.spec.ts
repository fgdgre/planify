import { describe, expect, it } from 'vitest'
import { countdown, dayName, daySummary, dayTitle, freeLabel, nextLabel, noteLine, planIn } from '../../app/widgets/dashboard/helpers/labels'

const at = (hour: number, minute = 0, day = 22) => new Date(2026, 11, day, hour, minute)
const NOW = at(10, 35)

describe('free time', () => {
  it('says how long, and until when or from when to when', () => {
    expect(freeLabel({ from: at(12, 30), to: at(16), isNow: true })).toBe('Free for 3 h 30 min, until 16:00')
    expect(freeLabel({ from: at(12, 30), to: at(14), isNow: false })).toBe('Free for 1 h 30 min, 12:30–14:00')
  })

  it('suggests an hour in it, from the next quarter on', () => {
    expect(planIn({ from: at(12, 38), to: at(16) })).toEqual({ start: at(12, 45), end: at(13, 45) })
    expect(planIn({ from: at(12, 30), to: at(13) })).toEqual({ start: at(12, 30), end: at(13) })
    expect(planIn({ from: at(12, 20), to: at(12, 50) })).toEqual({ start: at(12, 30), end: at(12, 50) })
  })
})

describe('the labels of the day', () => {
  it('counts down in words', () => {
    expect(countdown(at(11), NOW)).toBe('25 min')
    expect(countdown(at(10, 35, 22), at(10, 34, 22))).toBe('1 min')
    expect(countdown(at(12, 35), NOW)).toBe('2 h')
    expect(countdown(at(16), NOW)).toBe('5 h 25 min')
  })

  it('names days near today', () => {
    expect([dayName(at(9), NOW), dayName(at(9, 0, 23), NOW), dayName(at(9, 0, 25), NOW)]).toEqual(['Today', 'Tomorrow', 'Friday'])
  })

  it('titles the page with the date', () => {
    expect(dayTitle(NOW)).toBe('Tuesday, 22 December')
  })

  it('says what is up next', () => {
    expect(nextLabel(at(11), at(12), NOW)).toEqual({ lead: 'Next, in', value: '25 min', time: '11:00–12:00' })
    expect(nextLabel(at(10), at(12), NOW)).toEqual({ lead: 'Now, until', value: '12:00', time: '10:00–12:00' })
    expect(nextLabel(at(9, 0, 23), at(10, 0, 23), NOW)).toEqual({ lead: 'Next', value: 'Tomorrow', time: '09:00–10:00' })
  })

  it('sums up the day', () => {
    const day = { events: [{}], wholeDay: [], left: 3, freeFrom: at(17) }

    expect(daySummary(day)).toBe('3 events left, free from 17:00')
    expect(daySummary({ ...day, left: 1, freeFrom: null })).toBe('1 event left')
    expect(daySummary({ ...day, left: 0, freeFrom: null })).toBe('Done for today')
    expect(daySummary({ ...day, events: [], left: 0, freeFrom: null })).toBe('Nothing planned for today')
    expect(daySummary({ ...day, events: [], wholeDay: [{}], left: 0, freeFrom: null })).toBe('No appointments today')
  })

  it('shows the first line of a note', () => {
    expect(noteLine({ title: 'Q4 scope', content_text: '  Agree on the   export first. ' })).toBe('Q4 scope: Agree on the export first.')
    expect(noteLine({ title: 'Q4 scope', content_text: '' })).toBe('Q4 scope')
    expect(noteLine({ title: 'T', content_text: 'x'.repeat(200) })).toHaveLength(121)
    expect(noteLine({ title: 'T', content_text: 'Tom &amp; Ann&nbsp;agree' })).toBe('T: Tom & Ann agree')
  })
})
