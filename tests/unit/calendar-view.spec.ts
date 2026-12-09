import { describe, expect, it, vi } from 'vitest'
import { navigateCalendar, showDate, showWeekView } from '@entities/calendar/helpers/view'

const date = { toString: () => '2026-10-22' } as unknown as Temporal.PlainDate

describe('showWeekView', () => {
  it('switches the internal state to the week view on the given date', () => {
    const setView = vi.fn()

    showWeekView({ $app: { calendarState: { setView } } }, date)

    expect(setView).toHaveBeenCalledWith('week', date)
  })

  it.each([
    ['no internal app', {}],
    ['no calendar state', { $app: {} }],
    ['no setView', { $app: { calendarState: {} } }],
  ])('throws instead of doing nothing when there is %s', (_, app) => {
    expect(() => showWeekView(app, date)).toThrow(/Schedule-X internals changed/)
  })
})

const addDays = (value: Temporal.PlainDate, days: number) =>
  ({ toString: () => `${value.toString()}${days >= 0 ? '+' : ''}${days}` }) as unknown as Temporal.PlainDate

function appOn(view: string) {
  const selectedDate = { value: date }
  const app = {
    $app: {
      calendarState: { view: { value: view } },
      datePickerState: { selectedDate },
      config: {
        views: {
          value: [
            { name: 'day', backwardForwardFn: addDays, backwardForwardUnits: 1 },
            { name: 'week', backwardForwardFn: addDays, backwardForwardUnits: 7 },
          ],
        },
      },
    },
  }
  return { app, selectedDate }
}

describe('navigateCalendar', () => {
  it('steps forwards by the current view\'s page size', () => {
    const { app, selectedDate } = appOn('week')

    navigateCalendar(app, 'forwards')

    expect(selectedDate.value.toString()).toBe('2026-10-22+7')
  })

  it('steps backwards by the current view\'s page size', () => {
    const { app, selectedDate } = appOn('day')

    navigateCalendar(app, 'backwards')

    expect(selectedDate.value.toString()).toBe('2026-10-22-1')
  })

  it('leaves the date alone when the current view is unknown', () => {
    const { app, selectedDate } = appOn('list')

    navigateCalendar(app, 'forwards')

    expect(selectedDate.value).toBe(date)
  })

  it('throws instead of doing nothing when the date state is missing', () => {
    expect(() => navigateCalendar({ $app: {} }, 'forwards')).toThrow(/Schedule-X internals changed/)
  })
})

describe('showDate', () => {
  it('moves the selected date', () => {
    const { app, selectedDate } = appOn('week')
    const target = { toString: () => '2026-12-01' } as unknown as Temporal.PlainDate

    showDate(app, target)

    expect(selectedDate.value).toBe(target)
  })

  it('throws instead of doing nothing when there is no internal app', () => {
    expect(() => showDate({}, date)).toThrow(/Schedule-X internals changed/)
  })
})
