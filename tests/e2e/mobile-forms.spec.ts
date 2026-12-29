import { expect, test, type Page } from '@playwright/test'

const MIN_TAP = 44
const MIN_FONT = 16

async function horizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
}

async function tapArea(page: Page, selector: string) {
  return page.locator(selector).first().evaluate((element) => {
    const box = element.getBoundingClientRect()
    const after = getComputedStyle(element, '::after')
    const grow = (value: string) => Math.max(0, -(parseFloat(value) || 0))
    return {
      width: box.width + grow(after.left) + grow(after.right),
      height: box.height + grow(after.top) + grow(after.bottom),
    }
  })
}

test.describe('phone forms', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })

  for (const path of ['/login', '/signup']) {
    test(`${path} is a single column with no sideways scroll`, async ({ page }, testInfo) => {
      await page.goto(path)
      await expect(page.locator('form, input').first()).toBeVisible()

      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
      const input = page.getByPlaceholder('you@example.com')
      expect((await input.boundingBox())!.width).toBeGreaterThan(280)

      await testInfo.attach(`phone${path.replace('/', '-')}`, { body: await page.screenshot(), contentType: 'image/png' })
    })
  }

  test('event form fields fit and never trigger Safari zoom', async ({ page }) => {
    await page.goto('/demo/calendar?action=create')
    await page.getByTestId('event-form-when').click()
    const timeInputs = page.locator('input[type="time"]')
    await expect(timeInputs).toHaveCount(2)

    for (const input of await timeInputs.all()) {
      const box = (await input.boundingBox())!
      expect(box.x + box.width).toBeLessThanOrEqual(375)
    }

    const smallFonts = await page.locator('input:visible, textarea:visible').evaluateAll((elements, min) =>
      elements
        .filter((element) => !['checkbox', 'radio', 'range', 'color'].includes((element as HTMLInputElement).type))
        .map((element) => parseFloat(getComputedStyle(element).fontSize))
        .filter((size) => size < min), MIN_FONT)
    expect(smallFonts).toEqual([])
  })

  test('small controls get a finger-sized tap area', async ({ page }) => {
    await page.goto('/demo/notes')
    await expect(page.locator('main h1').first()).toBeVisible()

    for (const selector of ['[data-testid="mobile-menu-button"]', '[data-testid="notes-person"]']) {
      const area = await tapArea(page, selector)
      expect(area.width, selector).toBeGreaterThanOrEqual(MIN_TAP - 0.5)
      expect(area.height, selector).toBeGreaterThanOrEqual(MIN_TAP - 0.5)
    }
  })

  test('switches of two choices get a finger-sized tap area', async ({ page }) => {
    await page.goto('/demo/settings')
    await expect(page.locator('[role="tab"]').first()).toBeVisible()
    const area = await tapArea(page, '[role="tab"]')
    expect(Math.min(area.width, area.height)).toBeGreaterThanOrEqual(MIN_TAP - 0.5)
  })

  test('toasts leave the page header free', async ({ page }) => {
    await page.goto('/demo/notes')
    const toast = page.getByText('You have 3 new notifications')
    await expect(toast).toBeVisible()

    const header = (await page.locator('main > div').first().boundingBox())!
    const toastBox = (await toast.boundingBox())!
    expect(toastBox.y).toBeGreaterThanOrEqual(header.y + header.height)
  })
})

test.describe('desktop forms', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('login keeps the two-column layout', async ({ page }) => {
    await page.goto('/login')
    await expect(page.getByText('Up to 3 Google accounts on one calendar')).toBeVisible()
  })

  test('mouse users keep the compact controls', async ({ page }) => {
    await page.goto('/demo/notes')
    await expect(page.locator('main h1').first()).toBeVisible()
    const trigger = (await page.getByTestId('notes-person').boundingBox())!
    expect(trigger.height).toBeLessThan(MIN_TAP)
  })
})
