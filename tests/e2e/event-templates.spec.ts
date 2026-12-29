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

    test('are made and managed in the event form', async ({ page }) => {
      await page.goto('/demo/calendar?action=create')
      const save = page.getByRole('button', { name: 'Save template', exact: true })
      const form = page.getByTestId('template-form')
      await page.getByRole('textbox', { name: 'Event title' }).fill('Half written')
      await page.getByTestId('event-template').click()
      await page.getByTestId('template-new').click()
      await expect(page.getByTestId('template-name')).toHaveValue('Half written')
      await page.getByTestId('template-name').fill('')
      await save.click()
      await expect(page.getByText('Name is required')).toBeVisible()
      await page.getByTestId('template-name').fill('Gym')
      await form.getByRole('textbox', { name: 'Event title' }).fill('Gym with Sam')
      await form.getByTestId('template-note-new').click()
      await page.locator('aside').filter({ has: form }).getByRole('textbox', { name: 'Note title' }).fill('Training')
      if (width < 500) await page.getByTestId('note-back').click()
      await expect(form.getByTestId('event-form-note')).toHaveText('Training')
      await save.click()
      await expect(form).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Gym', exact: true })).toBeVisible()

      await page.getByTestId('template-manage').click()
      const manager = page.getByRole('dialog', { name: 'Templates' })
      await expect(manager.getByTestId('template-row')).toHaveCount(3)
      await expect(manager).toContainText('Gym with Sam, 1 h, with a note')
      await manager.getByTestId('template-row').filter({ hasText: 'Gym' }).getByTestId('template-edit').click()
      await form.getByTestId('event-form-when').click()
      await form.getByLabel('Usual start, if any').fill('18:00')
      await page.keyboard.press('Escape')
      await page.getByTestId('discard-no').click()
      await save.click()
      await expect(manager).toContainText('Gym with Sam, 1 h, at 6:00 PM, with a note')

      for (let left = 2; left >= 0; left--) {
        await manager.getByTestId('template-delete').first().click()
        await page.getByTestId('template-delete-confirm').click()
        await expect(manager.getByTestId('template-row')).toHaveCount(left)
      }
      await expect(manager.getByTestId('templates-empty')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(manager).toHaveCount(0)

      await expect(page.getByTestId('event-template')).toBeVisible()
      await expect(page.getByTestId('templates-none')).toBeVisible()
      await expect(page.getByRole('textbox', { name: 'Event title' })).toHaveValue('Half written')
    })

    test('an event is saved as a template in the same panel', async ({ page }) => {
      await page.goto('/demo/calendar')
      await page.locator('.sx__time-grid-event', { hasText: 'Dentist' }).first().click()
      await page.getByTestId('event-more').click()
      await page.getByRole('menuitem', { name: 'Save as template' }).click()
      const form = page.getByTestId('template-form')
      await expect(form.getByRole('textbox', { name: 'Event title' })).toHaveValue('Dentist')
      await expect(form.getByTestId('event-form-when')).toHaveText('1 h, usually at 4:00 PM')
      await page.getByRole('button', { name: 'Save template', exact: true }).click()
      await expect(page.getByText('Template saved')).toBeVisible()
      await expect(page.getByTestId('event-when')).toBeVisible()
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
