import { expect, test } from '@playwright/test'

for (const width of [390, 1280]) {
  test(`two events at the same time are marked, weighed and kept at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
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

test('an invitation says what it overlaps, and the switch is in Settings', async ({ page }) => {
  await page.goto('/demo/notifications')
  await page.getByRole('button', { name: /Design sync.*Overlaps "Client call"/s }).first().click()
  await expect(page.getByTestId('event-overlap')).toBeVisible()

  await page.goto('/demo/settings')
  await expect(page.getByText('Events at the same time').first()).toBeAttached()
})

test('the form warns before the event is saved', async ({ page }) => {
  await page.goto('/demo/calendar?action=create')
  await page.getByTestId('event-form-when').click()
  await page.getByLabel('Start time').fill('16:30')
  await page.getByLabel('End time').fill('17:30')
  await expect(page.getByTestId('event-form-overlap')).toHaveText('Overlaps Dentist by 30 min')
  await page.getByLabel('Start time').fill('19:00')
  await expect(page.getByTestId('event-form-overlap')).toHaveCount(0)
})
