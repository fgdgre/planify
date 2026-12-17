import { test, expect } from '@playwright/test'

test.describe('Time zone setting', () => {
  test.use({ timezoneId: 'Europe/Warsaw', viewport: { width: 1280, height: 900 } })

  test('follows the device until a zone is picked, then offers the way back', async ({ page }) => {
    await page.goto('/demo/settings')

    const status = page.getByTestId('time-zone-status')
    const select = page.getByTestId('time-zone-select')
    await expect(select).toContainText('Europe/Warsaw')
    await expect(page.getByTestId('time-zone-device-hint')).toHaveCount(0)

    await select.click()
    await page.getByRole('menuitem', { name: /^Asia\/Tokyo \(UTC\+9\)/ }).click()

    await expect(select).toContainText('Asia/Tokyo (UTC+9)')
    await expect(status).toContainText('Saved for your account')
    await expect(page.getByTestId('time-zone-device-hint')).toContainText('Europe/Warsaw')

    await page.getByTestId('time-zone-use-device').click()

    await expect(select).toContainText('Europe/Warsaw')
    await expect(page.getByTestId('time-zone-device-hint')).toHaveCount(0)
  })
})
