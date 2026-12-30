import { expect, test } from '@playwright/test'

test('undoing an unlinked note opens it beside its event again, and the panel keeps working', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/demo/calendar')
  await page.locator('.sx__time-grid-event', { hasText: 'Client call' }).first().click()
  const panel = page.locator('aside').filter({ has: page.getByTestId('event-when') })
  await panel.getByRole('button', { name: /Client call: Q4 scope/ }).click()
  const title = panel.getByRole('textbox', { name: 'Note title' })
  await expect(title).toHaveValue('Client call: Q4 scope')

  await panel.getByRole('button', { name: 'More' }).first().click()
  await page.getByRole('menuitem', { name: 'Unlink from this event' }).click()
  await expect(page.getByText('Note unlinked')).toBeVisible()
  await page.getByRole('button', { name: 'Undo', exact: true }).last().click()

  await expect(panel.getByTestId('event-when')).toBeInViewport()
  await expect(title).toHaveValue('Client call: Q4 scope')
  await expect(page).toHaveURL(/eventNoteId=/)

  await panel.getByRole('button', { name: 'Close the note' }).click()
  await expect(title).toHaveCount(0)
  await panel.getByRole('button', { name: /Client call: Q4 scope/ }).click()
  await expect(title).toHaveValue('Client call: Q4 scope')

  await panel.locator('.ProseMirror').click()
  await page.keyboard.type('Saved after undo. ')
  await panel.getByRole('button', { name: 'Save note', exact: true }).click()
  await expect(page.getByText(/Note (saved|updated)/i).first()).toBeVisible()

  await expect(title).toHaveCount(0)
  await panel.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page).not.toHaveURL(/eventId=/)
  expect(errors).toEqual([])
})
