import { describe, expect, it } from 'vitest'
import { planDay, upNext, weekOf } from '@entities/calendar/helpers/day-plan'
import { pairKeyOf } from '@shared/lib/conflict-key'
import type { CalendarEvent } from '@shared/types/calendar-event'

const at = (hour: number, minute = 0, day = 22) => new Date(2026, 11, day, hour, minute)
const NOW = at(10, 35)

const event = (id: string, from: Date, to: Date, over: Partial<CalendarEvent> = {}) =>
  ({
    id, title: id, start_at: from.toISOString(), end_at: to.toISOString(), all_day: false, status: 'confirmed', is_internal: false,
    google_account_id: 'acme', response_status: 'accepted', ical_uid: null, ...over,
  }) as CalendarEvent

const standup = event('standup', at(9), at(9, 15))
const call = event('call', at(11), at(12))
const sync = event('sync', at(11, 30), at(12, 30), { google_account_id: 'studio', response_status: 'needsAction' })
const dentist = event('dentist', at(16), at(17), { google_account_id: 'private' })
const day = [dentist, sync, standup, call]

describe('planDay', () => {
  it('orders the day and says what is over', () => {
    const { events } = planDay(day, NOW)

    expect(events.map(({ event: { id }, isOver }) => [id, isOver])).toEqual([['standup', true], ['call', false], ['sync', false], ['dentist', false]])
  })

  it('puts the line for now before the first event that has not started', () => {
    expect(planDay(day, NOW).nowBefore).toBe('call')
    expect(planDay(day, at(8)).nowBefore).toBe('standup')
    expect(planDay(day, at(20)).nowBefore).toBeNull()
  })

  it('finds a conflict once, on the later event', () => {
    const { events } = planDay(day, NOW)

    expect(events.map(({ overlaps }) => overlaps)).toEqual([null, null, { title: 'call', minutes: 30 }, null])
  })

  it('is quiet about a pair the person keeps', () => {
    const kept = new Set([pairKeyOf('sync', 'call')])
    expect(planDay(day, NOW, kept).events.every(({ overlaps }) => !overlaps)).toBe(true)
  })

  it('does not warn about conflicts that are over, declined or whole days', () => {
    const declined = { ...sync, response_status: 'declined' } as CalendarEvent
    const holiday = event('holiday', new Date('2026-12-22T00:00:00Z'), new Date('2026-12-23T00:00:00Z'), { all_day: true })

    expect(planDay(day, at(13)).events.every(({ overlaps }) => !overlaps)).toBe(true)
    expect(planDay([call, declined, holiday], NOW).events.every(({ overlaps }) => !overlaps)).toBe(true)
  })

  it('shows one meeting of two accounts once', () => {
    const same = event('call-2', at(11), at(12), { google_account_id: 'studio', ical_uid: 'x@google.com', response_status: 'declined' })
    const { events } = planDay([same, { ...call, ical_uid: 'x@google.com' }], NOW)

    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ event: { id: 'call' }, accountIds: ['acme', 'studio'], eventIds: ['call', 'call-2'], isDeclined: false, overlaps: null })
  })

  it('keeps two dates of one series apart', () => {
    const later = event('later', at(15), at(15, 30), { ical_uid: 'x@google.com' })

    expect(planDay([{ ...call, ical_uid: 'x@google.com' }, later], NOW).events).toHaveLength(2)
  })

  it('names free time of an hour or more, only ahead', () => {
    expect(planDay(day, NOW).free).toEqual([{ from: at(12, 30), to: at(16), before: 'dentist', isNow: false }])
    expect(planDay(day, at(8)).free.map(({ before }) => before)).toEqual(['standup', 'call', 'dentist'])
  })

  it('counts the time from now until the next event, from half an hour on', () => {
    expect(planDay(day, at(13)).free).toEqual([{ from: at(13), to: at(16), before: 'dentist', isNow: true }])
    expect(planDay(day, at(9, 20)).free[0]).toEqual({ from: at(9, 20), to: at(11), before: 'call', isNow: true })
    expect(planDay(day, at(15, 31)).free).toEqual([])
    expect(planDay([dentist], at(5)).free).toEqual([])
    expect(planDay([dentist], at(6)).free).toHaveLength(1)
  })

  it('is not free now while an event is running', () => {
    expect(planDay(day, at(11, 15)).free).toEqual([{ from: at(12, 30), to: at(16), before: 'dentist', isNow: false }])
  })

  it('does not call the time inside a long event free', () => {
    const workshop = event('workshop', at(11), at(17))

    expect(planDay([workshop, sync, event('evening', at(18), at(19))], NOW).free).toEqual([{ from: at(17), to: at(18), before: 'evening', isNow: false }])
  })

  it('counts what is left and says when the day ends', () => {
    expect(planDay(day, NOW)).toMatchObject({ left: 3, freeFrom: at(17) })
    expect(planDay(day, at(18))).toMatchObject({ left: 0, freeFrom: null })
    expect(planDay([event('night', at(23), at(2, 0, 23))], NOW)).toMatchObject({ left: 1, freeFrom: null })
  })

  it('marks invitations without an answer until they are over', () => {
    expect(planDay(day, NOW).events.filter(({ needsAnswer }) => needsAnswer).map(({ event: { id } }) => id)).toEqual(['sync'])
    expect(planDay(day, at(14)).events.some(({ needsAnswer }) => needsAnswer)).toBe(false)
  })

  it('leaves whole days out of the times', () => {
    const holiday = event('holiday', new Date('2026-12-22T00:00:00Z'), new Date('2026-12-23T00:00:00Z'), { all_day: true })
    const plan = planDay([holiday], NOW)

    expect(plan.wholeDay.map(({ event: { id } }) => id)).toEqual(['holiday'])
    expect(plan).toMatchObject({ events: [], left: 0, nowBefore: null })
  })
})

describe('upNext', () => {
  it('is the event that runs, until the following one is close', () => {
    expect(upNext([call, dentist], at(11, 20))?.event.id).toBe('call')
    expect(upNext([call, event('soon', at(12), at(13))], at(11, 52))?.event.id).toBe('soon')
  })

  it('is the next one otherwise, also on another day', () => {
    expect(upNext(day, NOW)?.event.id).toBe('call')
    expect(upNext([...day, event('tomorrow', at(9, 0, 23), at(10, 0, 23))], at(20))?.event.id).toBe('tomorrow')
  })

  it('never is a declined, cancelled or whole-day event', () => {
    const others = [
      event('no', at(11), at(12), { response_status: 'declined' }),
      event('off', at(11), at(12), { status: 'cancelled' }),
      event('holiday', new Date('2026-12-23T00:00:00Z'), new Date('2026-12-24T00:00:00Z'), { all_day: true }),
    ]

    expect(upNext(others, NOW)).toBeNull()
  })
})

describe('weekOf', () => {
  it('lists the events of every day from Monday, without declined ones', () => {
    const days = weekOf([...day, { ...call, id: 'no', response_status: 'declined' } as CalendarEvent, event('sunday', at(10, 0, 27), at(11, 0, 27))], NOW)

    expect(days.map(({ date, events, isToday }) => [date.getDate(), events.length, isToday])).toEqual([
      [21, 0, false], [22, 4, true], [23, 0, false], [24, 0, false], [25, 0, false], [26, 0, false], [27, 1, false],
    ])
  })
})
