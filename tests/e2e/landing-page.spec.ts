import { expect, test, type Page } from '@playwright/test'

test.skip(process.env.E2E_STATIC !== '1', 'needs the prerendered page: run with E2E_STATIC=1 after `nuxt generate`')

const PHONE = { width: 390, height: 844 }

const slowDown = async (page: Page) => {
  const session = await page.context().newCDPSession(page)
  await session.send('Network.enable')
  await session.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 })
}

const layoutShift = (page: Page) =>
  page.evaluate(() => new Promise<number>((resolve) => {
    let total = 0
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => {
      total += (entry as unknown as { value: number }).value
    })).observe({ type: 'layout-shift', buffered: true })
    setTimeout(() => resolve(total), 300)
  }))

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('shows every text and lets nothing move', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('#privacy h2')).toHaveCSS('opacity', '1')
    await page.waitForTimeout(1500)

    const state = await page.evaluate(() => {
      const isInvisible = (element: Element) => {
        for (let node: Element | null = element; node; node = node.parentElement) {
          if (getComputedStyle(node).opacity === '0') return true
        }
        return false
      }
      return {
        invisible: [...document.querySelectorAll('main h2, main h3, footer h2')]
          .filter((heading) => !heading.closest('.invisible') && isInvisible(heading))
          .map((heading) => heading.textContent),
        moving: document.getAnimations().filter((animation) => animation instanceof CSSAnimation).length,
      }
    })

    expect(state).toEqual({ invisible: [], moving: 0 })
  })
})

test('the headline reads as one sentence', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(3000)

  expect((await page.locator('h1').innerText()).replace(/\s+/g, ' ').trim()).toBe('Your whole day, from every Google account')
})

for (const width of [320, 390, 768, 1280]) {
  test(`nothing jumps while the page loads and words change at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await slowDown(page)
    await page.goto('/')

    const heights = new Set<number>()
    for (let turn = 0; turn < 22; turn += 1) {
      heights.add(await page.locator('h1').evaluate((heading) => Math.round(heading.getBoundingClientRect().height)))
      await page.waitForTimeout(450)
    }

    expect(await layoutShift(page)).toBeLessThan(0.05)
    expect([...heights]).toHaveLength(1)
  })
}

test('the comparison shows all three calendars on a phone', async ({ page }) => {
  await page.setViewportSize(PHONE)
  await page.goto('/guides/merge-google-calendars/')
  const table = page.locator('#compare table')
  await table.scrollIntoViewIfNeeded()

  for (const text of ['Private notes inside the event.', 'A Google Doc attached to the event', 'Notion pages attached to the event']) {
    const box = (await table.getByText(text).boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width)
  }
  for (const product of ['Planify', 'Google Calendar', 'Notion Calendar']) {
    await expect(table.getByText(product, { exact: true }).filter({ visible: true })).toHaveCount(5)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
})

test('events of three accounts come together in one day', async ({ page }) => {
  await page.goto('/')
  const day = page.getByTestId('hero-day')

  await expect(day).toHaveClass(/together/, { timeout: 5000 })
  await expect(day).not.toHaveClass(/together/, { timeout: 9000 })
})

for (const viewport of [PHONE, { width: 1280, height: 800 }]) {
  test(`a visitor sends an idea at ${viewport.width} px`, async ({ page }) => {
    const ideas: unknown[] = []
    await page.route('**/rest/v1/visitor_ideas', async (route) => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers })
      ideas.push(route.request().postDataJSON())
      return route.fulfill({ status: 201, headers })
    })
    await page.setViewportSize(viewport)
    await page.goto('/')

    const open = page.getByRole('button', { name: 'Share an idea' })
    await open.click()
    const dialog = page.getByRole('dialog', { name: 'Share an idea' })
    const box = (await dialog.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)

    expect(await page.evaluate(() => Boolean(document.elementFromPoint(40, 30)?.closest('header, nav')))).toBe(false)

    await dialog.getByLabel('Your idea').press('Escape')
    await expect(dialog).toBeHidden()
    await expect(open).toBeFocused()

    await open.click()
    await dialog.getByLabel('Your idea').fill('Show the weather')
    await dialog.getByRole('button', { name: 'Send' }).click()
    await expect(dialog.getByText('Thank you')).toBeVisible()
    expect(ideas).toEqual([{ message: 'Show the weather' }])
  })
}
