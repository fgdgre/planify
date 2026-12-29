import { expect, test, type Page } from '@playwright/test'

const startClockAt = (page: Page, now: string) =>
  page.addInitScript((start) => {
    const RealDate = Date
    const shift = start - RealDate.now()

    window.Date = class extends RealDate {
      constructor(...args: unknown[]) {
        super(...((args.length ? args : [RealDate.now() + shift]) as [number]))
      }

      static override now() {
        return RealDate.now() + shift
      }
    } as DateConstructor
  }, Date.parse(now))

const createEvent = async (page: Page, options: { now: string; pick?: [string, string] }) => {
  await startClockAt(page, options.now)
  await page.goto('/demo/calendar?date=2026-12-23')
  await page.getByTestId('calendar-new-event').click()

  const form = page.locator('form')
  await form.getByPlaceholder(/title/i).first().fill('Day off')
  await page.getByTestId('event-form-when').click()
  await form.getByText('All day', { exact: true }).click()

  if (options.pick) {
    for (const [index, day] of options.pick.entries()) {
      await page.getByTestId(index ? 'event-date-end' : 'event-date-start').click()
      await page.locator(`[data-reka-calendar-cell-trigger][data-value="${day}"]:not([data-outside-view])`).click()
    }
  }

  await page.getByRole('button', { name: 'Create event', exact: true }).click()
  await expect(page.getByText('Event created')).toBeVisible()
}

const daysCovered = async (page: Page) => {
  const bar = page.locator('.sx__date-grid-event', { hasText: 'Day off' })
  await expect(bar).toBeVisible()

  return bar.evaluate((element) => {
    const { left, right } = element.getBoundingClientRect()
    return [...document.querySelectorAll('[data-date-grid-date]')]
      .filter((day) => {
        const box = day.getBoundingClientRect()
        const middle = (box.left + box.right) / 2
        return middle > left && middle < right
      })
      .map((day) => day.getAttribute('data-date-grid-date'))
  })
}

const ZONES = [
  { timezoneId: 'Europe/Warsaw', justAfterMidnight: '2026-12-22T23:30:00Z', lateEvening: '2026-12-23T22:30:00Z' },
  { timezoneId: 'UTC', justAfterMidnight: '2026-12-23T00:30:00Z', lateEvening: '2026-12-23T23:30:00Z' },
  { timezoneId: 'America/New_York', justAfterMidnight: '2026-12-23T05:30:00Z', lateEvening: '2026-12-24T04:30:00Z' },
]

for (const { timezoneId, justAfterMidnight, lateEvening } of ZONES) {
  test.describe(`own all-day events in ${timezoneId}`, () => {
    test.use({ timezoneId, viewport: { width: 1280, height: 900 } })

    test('an event made just after midnight lands on today', async ({ page }) => {
      await createEvent(page, { now: justAfterMidnight })

      expect(await daysCovered(page)).toEqual(['2026-12-23'])
      await expect(page.getByText('Wednesday 23 December', { exact: true })).toBeVisible()
    })

    test('an event made late in the evening starts today', async ({ page }) => {
      await createEvent(page, { now: lateEvening, pick: ['2026-12-23', '2026-12-23'] })

      expect(await daysCovered(page)).toEqual(['2026-12-23'])
      await expect(page.getByText('Wednesday 23 December', { exact: true })).toBeVisible()
    })

    test('picked days stay the same in the grid, the details and the edit form', async ({ page }) => {
      await createEvent(page, { now: justAfterMidnight, pick: ['2026-12-21', '2026-12-22'] })

      expect(await daysCovered(page)).toEqual(['2026-12-21', '2026-12-22'])
      await expect(page.getByText('Monday 21 December – Tuesday 22 December', { exact: true })).toBeVisible()

      await page.getByRole('button', { name: 'Edit event', exact: true }).click()
      await page.getByRole('button', { name: 'Save event', exact: true }).click()
      await expect(page.getByText('Event updated')).toBeVisible()

      expect(await daysCovered(page)).toEqual(['2026-12-21', '2026-12-22'])
    })
  })
}
