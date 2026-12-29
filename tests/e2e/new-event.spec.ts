import { expect, test, type Page } from '@playwright/test'

test.use({ viewport: { width: 1440, height: 900 } })

const column = async (page: Page, index: number) => {
  await page.goto('/demo/calendar')
  await expect(page.locator('.sx__event').first()).toBeVisible()
  await page.waitForTimeout(400)
  const area = (await page.locator('[data-time-grid-date]').nth(index).boundingBox())!
  return { x: area.x + area.width / 2, at: (hour: number) => area.y + (area.height / 24) * hour }
}

test('dragging over free time shows the event at once and opens it with that time', async ({ page }) => {
  const { x, at } = await column(page, 0)
  const preview = page.getByTestId('new-event-preview')

  await page.mouse.move(x, at(17))
  await page.mouse.down()
  await page.mouse.move(x, at(18), { steps: 4 })
  await expect(preview).toContainText(/(17:00–18:00|5:00 PM–6:00 PM)/)
  await page.mouse.move(x, at(18.5), { steps: 3 })
  await expect(preview).toContainText(/(18:30|6:30 PM)/)
  await page.mouse.up()

  await expect(page.getByTestId('event-form-when')).toContainText(/(17:00–18:30|5:00 PM–6:30 PM)/)
  await page.getByRole('textbox', { name: 'Event title' }).fill('Gym')
  await expect(preview).toContainText('Gym')

  await page.getByRole('button', { name: 'Create event', exact: true }).click()
  await expect(page.locator('.sx__event', { hasText: 'Gym' })).toBeVisible()
  await expect(preview).toHaveCount(0)
})

test('a click takes an hour from the last half hour, and closing leaves nothing behind', async ({ page }) => {
  const { x, at } = await column(page, 0)
  await page.mouse.click(x, at(17.7))
  await expect(page.getByTestId('event-form-when')).toContainText(/(17:30–18:30|5:30 PM–6:30 PM)/)
  await expect(page.getByTestId('new-event-preview')).toBeVisible()

  await page.getByRole('button', { name: 'Cancel', exact: true }).first().click()
  await expect(page.getByTestId('new-event-preview')).toHaveCount(0)
})

test('dragging an event still moves it and makes no new one', async ({ page }) => {
  await column(page, 0)
  const event = page.locator('.sx__time-grid-event', { hasText: 'Weekly retro' })
  const box = (await event.boundingBox())!
  await page.mouse.move(box.x + 30, box.y + 20)
  await page.mouse.down()
  await page.waitForTimeout(300)
  await page.mouse.move(box.x + 30, box.y - 60, { steps: 6 })
  await expect(page.getByTestId('new-event-preview')).toHaveCount(0)
  await page.mouse.up()
  await expect(page.getByTestId('event-form')).toHaveCount(0)
  await expect(page.getByText('Event updated')).toBeVisible()
})

test('an event can end after midnight', async ({ page }) => {
  await page.goto('/demo/calendar?action=create')
  await page.getByRole('textbox', { name: 'Event title' }).fill('Night train')
  await page.getByTestId('event-form-when').click()
  await page.getByLabel('Start time').fill('22:00')
  await page.getByLabel('End time').fill('01:00')
  await expect(page.getByTestId('event-date')).toContainText('–')
  await page.getByRole('button', { name: 'Create event', exact: true }).click()
  await expect(page.getByText('Event created')).toBeVisible()
})

test('dates are chosen in the shared pickers, and Esc closes only the picker', async ({ page }) => {
  await page.goto('/demo/calendar?action=create')
  await page.getByRole('textbox', { name: 'Event title' }).fill('Dentist')
  await page.getByTestId('event-form-when').click()
  const days = page.locator('[data-reka-calendar-cell-trigger]')
  const before = await page.getByTestId('event-date').textContent()
  await page.getByTestId('event-date').click()
  await expect(days.first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(days).toHaveCount(0)
  await expect(page.getByTestId('event-date')).toHaveText(before!)

  await page.getByTestId('event-date').click()
  await page.locator('[data-reka-calendar-cell-trigger]:not([data-outside-view])', { hasText: /^15$/ }).click()
  await page.getByTestId('date-picker-done').click()
  await expect(days).toHaveCount(0)
  await expect(page.getByTestId('event-date')).toHaveText(/^\w{3} 15 \w{3}/)
  await expect(page.getByTestId('event-date')).not.toContainText('–')

  await page.getByTestId('event-form-repeat').click()
  await page.getByTestId('repeat-DAILY-1').click()
  await page.getByTestId('event-repeat-until').click()
  await page.locator('[data-reka-calendar-cell-trigger]:not([data-outside-view]):not([data-disabled])').first().click()
  await expect(days).toHaveCount(0)
  await expect(page.getByTestId('event-form')).toBeVisible()
})
