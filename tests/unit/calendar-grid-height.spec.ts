import { describe, expect, it } from 'vitest'
import {
  GRID_HOURS,
  MAX_HOUR_HEIGHT,
  MIN_HOUR_HEIGHT,
  gridHeightForViewport,
  hourHeightForViewport,
} from '@entities/calendar/helpers/scroll'

describe('calendar grid height', () => {
  it('fits 7 AM to 9 PM into the space left on a laptop screen', () => {
    expect(hourHeightForViewport(900)).toBe(46)
    expect(hourHeightForViewport(1000)).toBe(53)
  })

  it('never shrinks hours below the readable minimum', () => {
    expect(hourHeightForViewport(500)).toBe(MIN_HOUR_HEIGHT)
  })

  it('stops growing on very tall screens', () => {
    expect(hourHeightForViewport(2000)).toBe(MAX_HOUR_HEIGHT)
  })

  it('sizes the whole day grid from the hour height', () => {
    expect(gridHeightForViewport(900)).toBe(46 * GRID_HOURS)
  })
})
