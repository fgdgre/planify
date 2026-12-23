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
    await expect(page.locator('#event-colors').getByText('Work', { exact: true })).toHaveCount(2)
    await expect(page.locator('#event-colors input[type="text"]')).toHaveCount(0)
  })
})
