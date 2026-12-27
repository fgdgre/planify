import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'

vi.stubGlobal('computed', computed)
const { useWeeklyEventsChart } = await import('../../app/entities/charts/composables/useWeeklyEventsChart')

const zone = process.env.TZ

describe('the chart of the week', () => {
  beforeEach(() => {
    process.env.TZ = 'Europe/Warsaw'
    vi.useFakeTimers()
  })

  afterEach(() => {
    process.env.TZ = zone
    vi.useRealTimers()
  })

  it.each([
    ['clocks go forward', new Date('2026-03-25T10:00:00Z'), ['2026-03-29T21:30:00Z', '2026-03-29T22:30:00Z']],
    ['clocks go back', new Date('2026-10-21T10:00:00Z'), ['2026-10-25T22:30:00Z', '2026-10-25T23:30:00Z']],
  ])('counts late Sunday events on Sunday when the %s', (_name, now, [sunday, monday]) => {
    vi.setSystemTime(now)
    const { buckets } = useWeeklyEventsChart(ref([{ start_at: sunday! }, { start_at: monday! }]))

    expect(buckets.value.map(({ count }) => count)).toEqual([0, 0, 0, 0, 0, 0, 1])
  })
})
