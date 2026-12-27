import { describe, expect, it } from 'vitest'
import { eventFormErrors, moveEndWithStart } from '../../app/widgets/calendar/helpers/event-form'

const form = (over: Record<string, unknown> = {}) => ({
  title: 'Call',
  date: { start: new Date(2026, 11, 22), end: new Date(2026, 11, 22) },
  all_day: false,
  startTime: '10:00',
  endTime: '11:00',
  ...over,
})

describe('eventFormErrors', () => {
  it('accepts a complete event', () => {
    expect(eventFormErrors(form())).toEqual({})
    expect(eventFormErrors(form({ all_day: true, startTime: '', endTime: '' }))).toEqual({})
  })

  it('names every missing field at once', () => {
    expect(eventFormErrors(form({ title: '  ', date: { start: undefined, end: undefined } }))).toEqual({
      title: 'Title is required',
      date: 'Start and end dates are required',
    })
    expect(eventFormErrors(form({ endTime: '' }))).toEqual({ time: 'Choose a start and an end time' })
  })

  it('refuses an end that is not after the start', () => {
    const late = { time: 'The end must be after the start' }

    expect(eventFormErrors(form({ startTime: '14:00' }))).toEqual(late)
    expect(eventFormErrors(form({ startTime: '11:00' }))).toEqual(late)
    expect(eventFormErrors(form({ startTime: '23:00', endTime: '01:00', date: { start: new Date(2026, 11, 22), end: new Date(2026, 11, 23) } }))).toEqual({})
    expect(eventFormErrors(form({ all_day: true, date: { start: new Date(2026, 11, 23), end: new Date(2026, 11, 22) } }))).toEqual({
      date: 'The end must be after the start',
    })
  })
})

describe('moveEndWithStart', () => {
  it('keeps the length when the start time changes', () => {
    expect(moveEndWithStart(form({ startTime: '14:00' }), '10:00')).toMatchObject({ endTime: '15:00' })
  })

  it('moves the end to the next day and back', () => {
    const late = moveEndWithStart(form({ startTime: '23:30' }), '10:00')

    expect(late).toEqual({ endTime: '00:30', end: new Date(2026, 11, 23) })
    expect(moveEndWithStart(form({ startTime: '10:00', endTime: '00:30', date: { start: new Date(2026, 11, 22), end: new Date(2026, 11, 23) } }), '23:30')).toEqual({
      endTime: '11:00',
      end: new Date(2026, 11, 22),
    })
  })

  it('leaves the end alone when a time is missing or the length was already wrong', () => {
    expect(moveEndWithStart(form({ startTime: '' }), '10:00')).toBeNull()
    expect(moveEndWithStart(form({ endTime: '' }), '10:00')).toBeNull()
    expect(moveEndWithStart(form({ startTime: '09:00', endTime: '08:00' }), '10:00')).toBeNull()
  })
})
