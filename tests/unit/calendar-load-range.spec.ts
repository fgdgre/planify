import { describe, expect, it } from 'vitest'
import 'temporal-polyfill/global'
import { loadRangeFor } from '@entities/calendar/helpers/range'

const zoned = (value: string) => Temporal.ZonedDateTime.from(`${value}[Europe/Kyiv]`)

describe('loadRangeFor', () => {
  it('grows a single day to the Monday-to-Monday week around it', () => {
    const range = loadRangeFor({ start: zoned('2026-12-09T00:00'), end: zoned('2026-12-09T23:59:59') })

    expect(range.start.toString()).toBe(zoned('2026-12-07T00:00').toString())
    expect(range.end.toString()).toBe(zoned('2026-12-14T00:00').toString())
  })

  it('keeps a Sunday in the week that ends on it', () => {
    const range = loadRangeFor({ start: zoned('2026-12-13T00:00'), end: zoned('2026-12-13T23:59:59') })

    expect(range.start.toPlainDate().toString()).toBe('2026-12-07')
  })

  it('leaves week and month ranges alone', () => {
    const week = { start: zoned('2026-12-07T00:00'), end: zoned('2026-12-13T23:59:59') }
    const month = { start: zoned('2026-11-30T00:00'), end: zoned('2027-01-03T23:59:59') }

    expect(loadRangeFor(week)).toBe(week)
    expect(loadRangeFor(month)).toBe(month)
  })
})
