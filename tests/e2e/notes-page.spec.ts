import { expect, test } from '@playwright/test'

test.describe('notes page', () => {
  test.use({ viewport: { width: 1280, height: 844 } })

  test('opens the first note beside the list, and keeps text when another one is opened', async ({ page }) => {
    await page.goto('/demo/notes')
    const title = page.getByRole('textbox', { name: 'Note title' })
    const text = page.locator('.ProseMirror')
    await expect(title).toHaveValue('Client call: Q4 scope')
    await expect(page.getByTestId('note-page-save')).toHaveCount(0)

    await text.click()
    await page.keyboard.press('End')
    await page.keyboard.type(' Send the plan.')
    await expect(page.getByTestId('note-page-state')).toHaveText('Not saved yet')

    await page.getByTestId('note-card').filter({ hasText: 'Groceries' }).click()
    await expect(title).toHaveValue('Groceries')
    await page.getByTestId('note-card').filter({ hasText: 'Client call' }).click()
    await expect(text).toContainText('Send the plan.')
    await expect(page.getByTestId('note-page-save')).toHaveCount(0)
  })

  test('a note is written, saved, thrown back and deleted without a form', async ({ page }) => {
    await page.goto('/demo/notes')
    await page.getByRole('button', { name: 'Create Note' }).click()
    await expect(page.getByTestId('note-page-state')).toHaveText('New note')
    await page.getByRole('textbox', { name: 'Note title' }).fill('Trip')
    await page.keyboard.press('Enter')
    await page.keyboard.type('## Packing')
    await expect(page.locator('.ProseMirror h2')).toHaveText('Packing')
    await page.getByTestId('note-page-save').click()
    await expect(page.getByTestId('note-card').filter({ hasText: 'Trip' })).toHaveAttribute('aria-current', 'true')

    await page.locator('.ProseMirror').click()
    await page.keyboard.type(' list')
    await page.getByTestId('note-page-discard').click()
    await expect(page.locator('.ProseMirror h2')).toHaveText('Packing')

    await page.getByTestId('note-actions').click()
    await page.getByRole('menuitem', { name: 'Delete note' }).click()
    await expect(page.getByTestId('note-card').filter({ hasText: 'Trip' })).toHaveCount(0)
    await expect(page.getByRole('textbox', { name: 'Note title' })).toHaveValue('Client call: Q4 scope')
  })

  test('selected text gets a menu', async ({ page }) => {
    await page.goto('/demo/notes')
    await page.locator('.ProseMirror p').first().dblclick()
    await page.getByTestId('format-menu').getByRole('button', { name: 'Bold' }).click()
    await expect(page.locator('.ProseMirror strong')).toHaveCount(1)
  })
})
