import { expect, test } from '@playwright/test'

test.describe('closing with Esc', () => {
  test.use({ viewport: { width: 1280, height: 844 } })

  test('an empty form closes at once, a filled one asks and keeps the text', async ({ page }) => {
    await page.goto('/demo/calendar')
    await page.getByTestId('calendar-new-event').click()
    const form = page.getByTestId('event-form')
    await expect(form).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(form).toHaveCount(0)

    await page.getByTestId('calendar-new-event').click()
    const title = page.getByRole('textbox', { name: 'Event title' })
    await title.fill('Gym')
    await page.keyboard.press('Escape')
    const question = page.getByTestId('discard-question')
    await expect(question).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(question).toHaveCount(0)
    await expect(title).toHaveValue('Gym')

    await page.getByTestId('sidebar-overlay').click({ position: { x: 100, y: 400 } })
    await page.getByTestId('discard-yes').click()
    await expect(form).toHaveCount(0)

    await page.getByTestId('calendar-new-event').click()
    await expect(title).toHaveValue('')
  })

  test('an open menu closes first', async ({ page }) => {
    await page.goto('/demo/notes')
    await page.getByTestId('note-card').first().click()
    await page.getByTestId('note-actions').click()
    await expect(page.getByRole('menuitem').first()).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menuitem')).toHaveCount(0)
    await expect(page).toHaveURL(/noteId/)
  })

  test('going back in the browser asks as well', async ({ page }) => {
    await page.goto('/demo/notes')
    await expect(page.getByTestId('note-card').first()).toBeVisible()
    await expect(async () => {
      await page.mouse.click(25, 129)
      await expect(page).toHaveURL(/calendar/, { timeout: 1000 })
    }).toPass()
    await page.getByTestId('calendar-new-event').click()
    const title = page.getByRole('textbox', { name: 'Event title' })
    await title.fill('Gym')
    await page.evaluate(() => history.back())
    await expect(page.getByTestId('discard-question')).toBeVisible()
    await page.getByTestId('discard-no').click()
    await expect(title).toHaveValue('Gym')
    await expect(page).toHaveURL(/calendar/)
  })

  test('a changed note asks, and the focus stays inside the question', async ({ page }) => {
    await page.goto('/demo/notes')
    await page.getByTestId('note-card').first().click()
    await page.locator('.ProseMirror').click()
    await page.keyboard.type('More. ')
    await page.keyboard.press('Escape')
    const question = page.getByTestId('discard-question')
    await expect(question).toBeVisible()
    for (let turn = 0; turn < 4; turn += 1) {
      await page.keyboard.press('Tab')
      expect(await question.evaluate((node) => node.contains(document.activeElement))).toBe(true)
    }
    await page.getByTestId('discard-yes').click()
    await expect(page).not.toHaveURL(/noteId/)
  })
})

test('on a phone the note fills the screen and leads back to the event', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/demo/calendar')
  await page.getByTestId('calendar-new-event').click()
  await page.getByTestId('event-add-note').click()
  const form = page.getByTestId('event-form')
  await expect(form).toBeHidden()
  await page.getByRole('textbox', { name: 'Note title' }).first().fill('Agenda')

  await page.getByTestId('note-back').click()
  await expect(form).toBeVisible()
  await expect(page.getByTestId('event-form-note')).toHaveText('Agenda')

  await page.getByTestId('event-form-note').click()
  await page.getByRole('button', { name: 'Create event and note' }).click()
  await expect(page.getByText('Title is required')).toBeVisible()

  await page.getByRole('button', { name: 'Remove the note' }).click()
  await page.getByTestId('discard-yes').click()
  await expect(page.getByTestId('event-form-note')).toHaveCount(0)
  await expect(page.getByTestId('event-add-note')).toBeVisible()
})

test('the sections keep their order, and a click opens only one', async ({ page }) => {
  await page.goto('/demo/calendar?action=create')
  const form = page.getByTestId('event-form')
  const order = () => form.locator('[data-testid^="event-form-"], [data-testid^="event-template"], [data-testid^="event-add-"], input, textarea').evaluateAll((all) => all.map((one) => one.getAttribute('aria-label') ?? one.getAttribute('data-testid')))
  await expect(page.getByTestId('event-template')).toBeVisible()
  const before = await order()

  await page.getByTestId('event-form-priority').click()
  await page.getByTestId('priority-high').click()
  await page.getByRole('textbox', { name: 'Place' }).fill('Club')
  await page.getByTestId('event-form-repeat').click()
  await expect(page.getByTestId('priority-high')).toHaveCount(0)
  await page.getByTestId('repeat-WEEKLY-1').click()
  await expect(page.getByTestId('event-form-repeat')).toContainText('Weekly on')
  await page.getByTestId('event-form-repeat').click()
  expect(await order()).toEqual(before)
  await expect(page.getByTestId('event-form-priority')).toHaveText('High priority')
})
