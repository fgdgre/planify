import { test, expect } from '@playwright/test'

test.describe('Telegram setting', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('shows the card and says the demo has no Telegram', async ({ page }) => {
    await page.goto('/demo/settings')

    await expect(page.getByTestId('telegram-status')).toContainText('Not connected')
    await expect(page.getByTestId('telegram-lead-15')).toBeChecked()
    await expect(page.getByTestId('telegram-lead-60')).not.toBeChecked()

    await expect(page.getByTestId('telegram-detail-account_name')).toBeChecked()
    await expect(page.getByTestId('telegram-detail-account_email')).toBeChecked()
    await expect(page.getByTestId('telegram-detail-notes')).toBeChecked()
    await expect(page.getByTestId('telegram-detail-organizer')).not.toBeChecked()

    await expect(page.getByTestId('telegram-notification-event_cancelled')).toBeChecked()
    await expect(page.getByTestId('telegram-notification-event_deleted')).not.toBeChecked()

    await page.getByTestId('telegram-connect').click()

    await expect(page.getByTestId('telegram-error')).toHaveText('Telegram is not available in the demo.')
    await expect(page.getByTestId('telegram-open')).toHaveCount(0)
  })

  test('saves another name for a Google account', async ({ page }) => {
    await page.goto('/demo/settings')

    const name = page.locator('input[data-testid^="account-name-"]').first()
    const save = page.locator('button[data-testid^="account-name-save-"]')

    await expect(name).toHaveValue(/Alex Morgan/)
    await expect(save).toHaveCount(0)

    await name.fill('Work')
    await save.click()

    await expect(save).toHaveCount(0)
    await expect(name).toHaveValue('Work')
    await expect(page.locator('#event-colors').getByText('Work', { exact: true })).toHaveCount(1)
    await expect(page.locator('#event-colors input[type="text"]')).toHaveCount(0)
  })

  test('shows the browser channel and never asks for the permission in the demo', async ({ page }) => {
    await page.goto('/demo/settings')

    await expect(page.getByTestId('browser-status')).toContainText('Off.')
    await expect(page.getByTestId('browser-notification-event_moved')).toBeChecked()
    await expect(page.getByTestId('browser-notification-event_deleted')).not.toBeChecked()

    await page.getByTestId('browser-on').click()
    await expect(page.getByTestId('browser-error')).toHaveText('Browser notifications are not available in the demo.')
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0)
  })

  for (const width of [320, 390, 768]) {
    test(`three columns of switches fit at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.goto('/demo/settings')
      const boxes = await Promise.all(['notification-event_created', 'telegram-notification-event_created', 'browser-notification-event_created'].map(async (id) => (await page.getByTestId(id).locator('..').boundingBox())!))

      expect(new Set(boxes.map((box) => Math.round(box.y))).size).toBe(1)
      expect(boxes[2]!.x + boxes[2]!.width).toBeLessThanOrEqual(width - 16)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    })
  }
})

for (const width of [320, 1280]) {
  test(`the email of the account can be typed over at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/demo/settings')
    const email = page.getByTestId('account-email')
    await expect(email).not.toHaveValue('')
    await expect(page.getByTestId('account-email-save')).toHaveCount(0)
    await expect(page.getByTestId('sign-in-ways')).toContainText('Email and password')
    await expect(page.getByTestId('sign-in-remove')).toHaveCount(0)

    await email.fill('new@example.com')
    await page.getByTestId('account-email-save').click()

    await expect(page.getByTestId('account-email-error')).toContainText('cannot be changed in the demo')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })
}
