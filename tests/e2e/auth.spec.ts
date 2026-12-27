import { test, expect } from '@playwright/test'

test.describe('Auth pages', () => {
  test('login page loads with email and password inputs', async ({ page }) => {
    await page.goto('/login')

    await expect(page.getByRole('heading', { name: 'Login to Planify' })).toBeVisible()
    await expect(page.getByTestId('email-input')).toBeVisible()
    await expect(page.getByTestId('password-input')).toBeVisible()
  })

  test('shows validation errors when submitting an empty login form', async ({ page }) => {
    await page.goto('/login')

    await page.getByRole('button', { name: 'Login' }).click()

    await expect(page.getByText('Email is required.')).toBeVisible()
    await expect(page.getByText('Password is required.')).toBeVisible()
  })

  test('navigates from login to signup via the marketing link', async ({ page }) => {
    await page.goto('/login')

    await page.getByRole('link', { name: 'Sign up for Planify' }).click()

    await expect(page).toHaveURL(/\/signup$/)
  })

  test('forgot-password link from login routes to the reset email form', async ({ page }) => {
    await page.goto('/login')

    await page.getByRole('link', { name: 'Forgot password?' }).click()

    await expect(page).toHaveURL(/\/forgot-password$/)
    await expect(page.getByTestId('email-input')).toBeVisible()
  })

  test('login lists what Planify offers today next to the form', async ({ page }) => {
    await page.goto('/login')

    await expect(page.getByRole('heading', { name: 'Your schedule, unified' })).toBeVisible()
    await expect(page.getByText('Only you can see your data')).toBeVisible()
    await expect(page.getByText('Free, with no paid plan')).toBeVisible()
    await expect(page.getByText('Beautiful design')).toHaveCount(0)
  })

  test('signup shows the same list and no trial or user-count claims', async ({ page }) => {
    await page.goto('/signup')

    await expect(page.getByText('One feed of invites and changes')).toBeVisible()
    await expect(page.getByText(/free trial|credit card|thousands of users/i)).toHaveCount(0)
  })

  test('landing explains how calendar data is protected and links to the privacy policy', async ({ page }) => {
    await page.goto('/')

    const security = page.locator('#privacy')
    await expect(security.getByRole('heading', { name: 'What happens with your calendar' })).toBeVisible()
    await expect(security.getByRole('heading', { level: 3 })).toHaveCount(4)

    await security.getByRole('link', { name: 'Read the privacy policy' }).click()
    await expect(page).toHaveURL(/\/privacy-policy\/?$/)
  })

  for (const { path, button } of [
    { path: '/login', button: 'Login' },
    { path: '/signup', button: 'Create account' },
  ]) {
    test(`an error on ${path} has space above the Google button`, async ({ page }) => {
      await page.route('https://challenges.cloudflare.com/**', (route) => route.abort())
      await page.route('**/auth/v1/**', (route) =>
        route.fulfill({
          status: route.request().method() === 'OPTIONS' ? 200 : 400,
          headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
          json: { code: 400, error_code: 'other', msg: 'Something went wrong' },
        }),
      )
      await page.goto(path)
      await page.getByTestId('email-input').fill('demo@example.com')
      await page.getByTestId('password-input').fill('Test-1234567')
      if (path === '/signup') await page.getByPlaceholder('Your first name').fill('Demo')
      await page.locator('form').getByRole('button', { name: button, exact: true }).click()

      await expect(page.getByTestId('inline-alert')).toBeVisible()

      const alert = (await page.getByTestId('inline-alert').boundingBox())!
      const google = (await page.getByRole('button', { name: /with Google/ }).boundingBox())!
      expect(google.y - alert.y - alert.height).toBeGreaterThanOrEqual(16)
    })
  }
})
