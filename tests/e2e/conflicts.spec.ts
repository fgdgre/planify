import { expect, test } from '@playwright/test'

const MORNING = () => {
  const RealDate = Date
  const morning = new RealDate()
  morning.setHours(8, 40, 0, 0)
  const shift = morning.getTime() - RealDate.now()

  window.Date = class extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length) super(...(args as [number]))
      else super(RealDate.now() + shift)
    }

    static now() {
      return RealDate.now() + shift
    }
  } as DateConstructor
}

for (const width of [390, 1280]) {
  test(`two events at the same time are marked, weighed and kept at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.addInitScript(MORNING)
    await page.goto('/demo/calendar')
    const marked = page.locator('.sx__time-grid-event.is-conflict')
    await expect(marked).toHaveCount(2)

    await marked.filter({ hasText: 'Design sync' }).click()
    await expect(page.getByTestId('conflict-advice')).toHaveText('“Client call” has the higher priority.')
    await page.getByTestId('conflict-this').click()
    await expect(page.getByTestId('conflict-advice')).toHaveText('This event has the higher priority.')
    await expect(page.getByTestId('event-priority-menu')).toHaveText('High priority')

    await page.getByTestId('conflict-keep').click()
    await expect(page.getByTestId('event-overlap')).toContainText('You keep both.')
    await expect(marked).toHaveCount(0)
    await page.getByTestId('conflict-undo').click()
    await expect(marked).toHaveCount(2)
  })
}

test('a conflict is one line of news, and its switch is in Settings', async ({ page }) => {
  await page.addInitScript(MORNING)
  await page.goto('/demo/notifications')
  await page.getByRole('button', { name: /Client call and Design sync/ }).first().click()
  await expect(page.getByTestId('event-overlap')).toBeVisible()

  await page.goto('/demo/settings')
  await expect(page.getByText('Events at the same time').first()).toBeAttached()
})
