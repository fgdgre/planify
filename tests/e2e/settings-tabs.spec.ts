import { expect, test, type Page } from '@playwright/test'

const SECTIONS = ['integrations', 'appearance', 'templates', 'date-and-time', 'notifications', 'account', 'feedback']

const tab = (page: Page, id: string) => page.getByTestId(`settings-tab-${id}`)
const expectActive = async (page: Page, id: string) => {
  await expect(tab(page, id)).toHaveAttribute('aria-current', 'true')
  await expect(page.locator('[data-testid^="settings-tab-"][aria-current="true"]')).toHaveCount(1)
}
const scrollBy = async (page: Page, distance: number) => {
  await page.getByTestId('settings-scroll').hover({ position: { x: 400, y: 300 } })
  await page.mouse.wheel(0, distance)
}

for (const viewport of [{ width: 1160, height: 800 }, { width: 1280, height: 800 }, { width: 1720, height: 1000 }]) {
  test.describe(`settings tabs at ${viewport.width}`, () => {
    test.use({ viewport })

    test('sit to the left of a centered page and stay in view', async ({ page }) => {
      await page.goto('/demo/settings')
      await expectActive(page, 'integrations')

      const tabs = (await page.getByTestId('settings-tabs').boundingBox())!
      const content = (await page.getByTestId('settings-content').boundingBox())!
      const area = (await page.getByTestId('settings-scroll').boundingBox())!

      const gap = content.x - (tabs.x + tabs.width)
      expect(gap).toBeGreaterThanOrEqual(0)
      expect(gap).toBeLessThanOrEqual(16)
      await expect(page.getByTestId('settings-tabs')).toHaveCSS('border-left-width', '1px')
      expect(content.width).toBeLessThanOrEqual(720)
      expect(Math.abs(content.x + content.width / 2 - (area.x + area.width / 2))).toBeLessThanOrEqual(1)

      await scrollBy(page, 5000)
      await expectActive(page, 'feedback')
      expect(Math.abs((await page.getByTestId('settings-tabs').boundingBox())!.y - tabs.y)).toBeLessThanOrEqual(1)
    })

    test('follow the scroll through every section', async ({ page }) => {
      await page.goto('/demo/settings')
      await expectActive(page, 'integrations')

      const seen: string[] = []
      const distance = await page.getByTestId('settings-scroll').evaluate((area) => area.scrollHeight - area.clientHeight)
      for (let step = 0; step <= Math.ceil(distance / 40) + 5; step += 1) {
        const id = (await page.locator('[data-testid^="settings-tab-"][aria-current="true"]').getAttribute('data-testid'))!
        if (seen.at(-1) !== id) seen.push(id)
        await scrollBy(page, 40)
        await page.waitForTimeout(20)
      }

      expect(seen).toEqual(SECTIONS.map((id) => `settings-tab-${id}`))
    })
  })
}

test.describe('settings tabs', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('open the picked section and keep it marked', async ({ page }) => {
    await page.goto('/demo/settings')

    for (const id of ['notifications', 'date-and-time', 'feedback', 'integrations']) {
      await tab(page, id).click()
      await page.waitForTimeout(900)
      await expectActive(page, id)
      await expect(page.locator(`#${id} h2`)).toBeInViewport()
    }
  })

  test('the feedback link opens the page on Feedback', async ({ page }) => {
    await page.goto('/demo/settings#feedback')

    await expect(page.locator('#feedback h2')).toBeInViewport()
    await expectActive(page, 'feedback')
  })
})

test.describe('settings tabs on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('are one row on top that does not cover the section', async ({ page }) => {
    await page.goto('/demo/settings')
    const tabs = page.getByTestId('settings-tabs')
    expect((await tabs.boundingBox())!.height).toBeLessThanOrEqual(64)

    await tab(page, 'date-and-time').click()
    await page.waitForTimeout(900)
    await expectActive(page, 'date-and-time')

    const bar = (await tabs.boundingBox())!
    const heading = (await page.locator('#date-and-time h2').boundingBox())!
    expect(heading.y).toBeGreaterThanOrEqual(bar.y + bar.height)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)

    await tab(page, 'feedback').click()
    await page.waitForTimeout(900)
    await expect(tab(page, 'feedback')).toBeInViewport({ ratio: 0.99 })
  })
})
