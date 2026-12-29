import { expect, test } from '@playwright/test'

for (const width of [390, 1280]) {
  test.describe(`templates at ${width} px`, () => {
    test.use({ viewport: { width, height: 844 } })

    test('fill a new event, repeat it and delete all its dates', async ({ page }) => {
      await page.goto('/demo/calendar')
      await page.getByTestId('calendar-new-event').click()
      await page.getByTestId('event-template').click()
      await page.getByRole('button', { name: 'Weekly planning', exact: true }).click()
      await page.getByTestId('event-form-repeat').click()

      await expect(page.getByRole('textbox', { name: 'Event title' })).toHaveValue('Weekly planning')
      await expect(page.getByTestId('repeat-day-MO')).toHaveAttribute('aria-pressed', 'true')
      await page.getByRole('button', { name: 'Create event and note' }).click()
      await expect(page.getByTestId('event-repeats')).toHaveText('Repeats weekly on Mon')

      await page.getByRole('button', { name: 'Cancel', exact: true }).first().click()
      await page.getByTestId('event-more').click()
      await page.getByRole('menuitem', { name: 'Delete this and later dates' }).click()
      await expect(page.getByText(/^1[34] events deleted$/)).toBeVisible()
    })

    test('are made in Settings', async ({ page }) => {
      await page.goto('/demo/settings')
      await expect(page.getByTestId('template-row')).toHaveCount(2)
      await page.getByTestId('template-new').click()
      await page.getByTestId('template-save').click()
      await expect(page.getByText('Name is required')).toBeVisible()

      await page.getByTestId('template-name').fill('Gym')
      await page.getByTestId('template-title').fill('Gym with Sam')
      await page.getByTestId('template-save').click()
      await expect(page.getByTestId('template-row')).toHaveCount(3)
      await expect(page.getByTestId('templates')).toContainText('Gym with Sam, 1 h')
    })
  })
}

test('both parts of the panel header reach from its top to its line', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 844 })
  await page.goto('/demo/calendar')
  await page.getByTestId('calendar-new-event').click()
  await page.getByTestId('event-template').click()
  await page.getByRole('button', { name: 'Client call', exact: true }).click()

  const part = page.getByTestId('split-sidebar-context-header').last()
  await expect(part).toHaveCSS('height', '63px')
})

for (const width of [390, 1280]) {
  test(`the line under the header of a panel meets the line of the page at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })

    for (const [path, button] of [['/demo/calendar', 'New Event'], ['/demo/notes', 'Create Note']] as const) {
      await page.goto(path)
      await page.getByRole('button', { name: button }).first().click()
      const panel = page.getByTestId('sidebar-title-wrapper').filter({ has: page.getByTestId('split-sidebar-context-header') })
      await expect(panel.filter({ hasText: /(New event|Create note|New note)/i }).first()).toBeInViewport()

      const line = (box: { y: number; height: number } | null) => box!.y + box!.height
      expect(line(await panel.filter({ hasText: /(New event|Create note|New note)/i }).first().boundingBox())).toBe(line(await page.getByTestId('page-header').boundingBox()))
    }
  })
}
