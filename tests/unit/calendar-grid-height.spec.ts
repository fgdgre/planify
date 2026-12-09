import { describe, expect, it } from 'vitest'
import {
  GRID_HOURS,
  MAX_HOUR_HEIGHT,
  MIN_HOUR_HEIGHT,
  gridHeightForViewport,
  hourHeightForViewport,
} from '@entities/calendar/helpers/scroll'

describe('calendar grid height', () => {
  it('fits twelve hours into the space left on a laptop screen', () => {
    expect(hourHeightForViewport(900)).toBe(59)
    expect(hourHeightForViewport(720)).toBe(44)
  })

  it('never shrinks hours below the readable minimum', () => {
    expect(hourHeightForViewport(500)).toBe(MIN_HOUR_HEIGHT)
  })

  it('stops growing on very tall screens', () => {
    expect(hourHeightForViewport(2000)).toBe(MAX_HOUR_HEIGHT)
  })

  it('sizes the whole day grid from the hour height', () => {
    expect(gridHeightForViewport(900)).toBe(59 * GRID_HOURS)
  })
})
