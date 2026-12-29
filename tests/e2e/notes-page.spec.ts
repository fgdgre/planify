import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 1280, height: 844 } })

test('a section folds in its place, and the others stay', async ({ page }) => {
  await page.goto('/demo/notes')
  const groups = page.getByTestId('note-group')
  await expect(groups).toHaveCount(3)

  const coming = groups.filter({ has: page.getByTestId('notes-section-coming') }).getByTestId('note-card')
  await expect(coming.first()).toBeVisible()
  await page.getByTestId('notes-section-coming').click()
  await expect(coming).toHaveCount(0)
  await expect(groups).toHaveCount(3)
  await expect(page.getByTestId('note-card').filter({ hasText: 'Groceries' })).toBeVisible()
})

test('a note is written like a page, in line with its header, and deleted', async ({ page }) => {
  await page.goto('/demo/notes')
  await page.getByRole('button', { name: 'Create Note' }).click()
  const title = page.getByRole('textbox', { name: 'Note title' }).last()
  await title.fill('Trip')
  await page.keyboard.press('Enter')
  await page.keyboard.type('## Packing')
  const heading = page.locator('.ProseMirror h2').last()
  await expect(heading).toHaveText('Packing')

  const left = async (locator: typeof title) => (await locator.boundingBox())!.x
  const header = page.getByTestId('split-sidebar-main-title').last()
  await expect.poll(async () => (await left(title)) - (await left(header))).toBe(0)
  await expect.poll(async () => (await left(heading)) - (await left(header))).toBe(0)

  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page.getByTestId('note-card').filter({ hasText: 'Trip' })).toBeVisible()
  await page.getByTestId('note-actions').click()
  await page.getByRole('menuitem', { name: 'Delete note' }).click()
  await expect(page.getByTestId('note-card').filter({ hasText: 'Trip' })).toHaveCount(0)
})

test('selected text gets a menu', async ({ page }) => {
  await page.goto('/demo/notes')
  await page.getByTestId('note-card').first().click()
  await page.locator('.ProseMirror p').first().dblclick()
  await page.getByTestId('format-menu').getByRole('button', { name: 'Bold' }).click()
  await expect(page.locator('.ProseMirror strong')).toHaveCount(1)
})
