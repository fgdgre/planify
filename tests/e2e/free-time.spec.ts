import { expect, test } from '@playwright/test'

for (const width of [390, 1280]) {
  test(`free time on Home opens a new event in it at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/demo')
    await expect(page.getByTestId('home-free')).toContainText(/Free for 3 h 30 min, (12:30–16:00|12:30 PM–4:00 PM)/)
    await page.getByTestId('home-plan').click()
    await expect(page.getByTestId('event-form-when')).toContainText(/(12:30–13:30|12:30 PM–1:30 PM)/)
  })
}

test('an overlapping event moves to the next free time with one click', async ({ page }) => {
  await page.goto('/demo/calendar?action=create')
  await page.getByTestId('event-form-when').click()
  await page.getByLabel('Start time').fill('11:15')
  await expect(page.getByTestId('event-form-overlap')).toBeVisible()
  await page.getByTestId('event-form-free').click()
  await expect(page.getByTestId('event-form-when')).toContainText(/(12:30–13:30|12:30 PM–1:30 PM)/)
  await expect(page.getByTestId('event-form-overlap')).toHaveCount(0)
})
