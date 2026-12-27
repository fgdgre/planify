import { expect, test, type FrameLocator, type Page } from '@playwright/test'

/**
 * The landing embeds the real app (/demo/**) in a sandboxed iframe and drives it
 * with postMessage. This suite is the guard that an app change can never break
 * that silently, so it must run against the production build served with the
 * real `_headers` (E2E_STATIC=1, see playwright.config.ts): the dev server has
 * no CSP, no framing headers and no CORS on /_nuxt, so it would prove nothing.
 */
test.skip(process.env.E2E_STATIC !== '1', 'needs the production build served with _headers: run with E2E_STATIC=1 after `nuxt generate`')

/** Hosts the landing must never contact: the real backend and Google. */
const FORBIDDEN_HOST = /supabase\.co$|google/
/** The tour is paced for people (cursor glides, typing, pauses), so one step takes several seconds. */
const STEP_TIMEOUT = 30_000

interface DemoMessage {
  source: string
  type: string
  step?: number
  reason?: string
}

declare global {
  interface Window {
    __demoMessages: DemoMessage[]
  }
}

/** Records every message the demo posts to the landing, before any page script runs. */
async function recordDemoMessages(page: Page) {
  await page.addInitScript(() => {
    window.__demoMessages = []
    window.addEventListener('message', (event) => {
      const data = event.data
      if (data && typeof data === 'object' && data.source === 'planify-demo') window.__demoMessages.push(data)
    })
  })
}

const demoMessages = (page: Page) => page.evaluate(() => window.__demoMessages)

const waitForMessage = (page: Page, type: string, step?: number) =>
  page.waitForFunction(
    ({ type, step }) => window.__demoMessages.some((m) => m.type === type && (step === undefined || m.step === step)),
    { type, step },
    { timeout: STEP_TIMEOUT },
  )

/** Scrolls so the middle of the viewport sits in the scroll sentinel of `step`, which is what activates it. */
async function scrollToStep(page: Page, step: number) {
  await page.locator('[data-testid="demo-step-sentinel"]').nth(step - 1).waitFor({ state: 'attached' })
  await page.evaluate((step) => {
    const sentinel = document.querySelectorAll('[data-testid="demo-step-sentinel"]')[step - 1]
    if (!sentinel) throw new Error(`no scroll sentinel for step ${step}`)
    const rect = sentinel.getBoundingClientRect()
    window.scrollBy(0, rect.top + rect.height / 2 - window.innerHeight / 2)
  }, step)
}

async function openDemo(page: Page): Promise<FrameLocator> {
  await recordDemoMessages(page)
  await page.goto('/')
  // Start the tour on step 1 before the iframe loads: `ready` makes the landing send the current step.
  await scrollToStep(page, 1)
  await waitForMessage(page, 'ready')
  return page.frameLocator('iframe[title="Interactive Planify demo"]')
}

test.use({ viewport: { width: 1440, height: 900 } })

test.describe('Landing demo', () => {
  test('walks the whole tour inside the sandboxed iframe without errors', async ({ page }) => {
    test.setTimeout(120_000)

    const forbiddenRequests: string[] = []
    page.on('request', (request) => {
      if (FORBIDDEN_HOST.test(new URL(request.url()).hostname)) forbiddenRequests.push(request.url())
    })

    const demo = await openDemo(page)
    await expect(page.locator('iframe[title="Interactive Planify demo"]')).toHaveAttribute('sandbox', 'allow-scripts')

    await waitForMessage(page, 'accounts')
    await waitForMessage(page, 'step-done', 1)
    await expect(demo.locator('.sx__event', { hasText: 'Design sync' }).first()).toBeVisible({ timeout: STEP_TIMEOUT })
    await expect(demo.locator('.tour-cursor--visible')).toHaveCount(1)

    await scrollToStep(page, 2)
    await waitForMessage(page, 'step-done', 2)
    await expect(demo.getByText('Note Design sync', { exact: false }).first()).toBeVisible({ timeout: STEP_TIMEOUT })

    await scrollToStep(page, 3)
    await waitForMessage(page, 'step-done', 3)
    await expect(demo.getByTestId('home-next')).toContainText('25 min')
    await expect(demo.getByTestId('home-overlap')).toBeVisible()

    await scrollToStep(page, 4)
    await waitForMessage(page, 'step-done', 4)
    await expect(demo.getByRole('heading', { name: 'Notifications' })).toBeVisible()

    await scrollToStep(page, 5)
    await waitForMessage(page, 'step-done', 5)
    await expect(demo.getByTestId('home-date')).toBeVisible()
    await expect(demo.locator('.tour-cursor--visible')).toHaveCount(0)


    const messages = await demoMessages(page)
    expect(messages.some((m) => m.type === 'ready')).toBe(true)
    expect(messages.filter((m) => m.type === 'error' || m.type === 'step-failed')).toEqual([])
    expect(forbiddenRequests).toEqual([])
    // The poster fallback must not have kicked in: the iframe is still there.
    await expect(page.locator('iframe[title="Interactive Planify demo"]')).toHaveCount(1)
  })

  test('wheel-scrolling the page over the demo keeps the tour running', async ({ page }) => {
    await openDemo(page)
    await waitForMessage(page, 'step-done', 1)

    const box = (await page.locator('iframe[title="Interactive Planify demo"]').boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    const before = await page.evaluate(() => window.scrollY)
    await page.mouse.wheel(0, 300)

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before)
    await expect(page.getByRole('button', { name: 'Continue the tour' })).toBeHidden()
    expect((await demoMessages(page)).some((m) => m.type === 'user-took-control')).toBe(false)

    // The tour is still alive: scrolling on to the next sentinel moves the demo along.
    await scrollToStep(page, 2)
    await waitForMessage(page, 'step-done', 2)
  })

  test('replaying step 2 deletes its note and writes it again', async ({ page }) => {
    test.setTimeout(120_000)

    const demo = await openDemo(page)
    const stepDoneCount = (step: number) =>
      page.evaluate((step) => window.__demoMessages.filter((m) => m.type === 'step-done' && m.step === step).length, step)

    await scrollToStep(page, 2)
    await waitForMessage(page, 'step-done', 2)
    await scrollToStep(page, 3)
    await waitForMessage(page, 'step-done', 3)
    await expect(demo.getByTestId('home-event').filter({ hasText: 'Design sync' }).getByTestId('home-event-note')).toHaveCount(1)

    await scrollToStep(page, 2)
    await expect.poll(() => stepDoneCount(2), { timeout: STEP_TIMEOUT }).toBe(2)
    await scrollToStep(page, 3)
    await expect.poll(() => stepDoneCount(3), { timeout: STEP_TIMEOUT }).toBe(2)
    await expect(demo.getByTestId('home-event').filter({ hasText: 'Design sync' }).getByTestId('home-event-note')).toHaveCount(1)

    const messages = await demoMessages(page)
    expect(messages.filter((m) => m.type === 'error' || m.type === 'step-failed')).toEqual([])
  })

  test('clicking the demo hands over control and the tour can continue', async ({ page }) => {
    const demo = await openDemo(page)
    await waitForMessage(page, 'step-done', 1)

    await page.getByRole('button', { name: 'Click to try it yourself' }).click()
    await waitForMessage(page, 'user-took-control')
    await expect(demo.locator('.tour-cursor--visible, .tour-glow--visible')).toHaveCount(0)

    const resume = page.getByRole('button', { name: 'Continue the tour' })
    await resume.click()
    await expect(resume).toBeHidden()
  })

  test('the switches above the app hide an account in the app', async ({ page }) => {
    const demo = await openDemo(page)
    await waitForMessage(page, 'step-done', 1)
    const studio = page.getByRole('button', { name: 'studio.io' })
    const events = demo.locator('.sx__event', { hasText: 'Design sync' })
    await expect(events).toHaveCount(1)

    await studio.click()
    await expect(studio).toHaveAttribute('aria-pressed', 'false')
    await expect(events).toHaveCount(0)

    await studio.click()
    await expect(studio).toHaveAttribute('aria-pressed', 'true')
    await expect(events).toHaveCount(1)
  })

  test('skip is on the screen during the tour and jumps to the next section', async ({ page }) => {
    await openDemo(page)
    const skip = page.getByRole('button', { name: 'Skip the tour' })
    await expect(skip).toBeInViewport({ ratio: 1 })
    await skip.click()

    await expect(page.locator('#free-time')).toBeFocused()
    await expect(page.locator('#free-time h2')).toBeInViewport()
  })

  test('the last step leaves the app to the visitor without another click', async ({ page }) => {
    const demo = await openDemo(page)
    await scrollToStep(page, 5)
    await waitForMessage(page, 'step-done', 5)

    await expect(page.getByTestId('demo-copy')).toContainText('Now you try')
    await demo.getByTestId('home-event').filter({ hasText: 'Dentist' }).getByRole('button', { name: 'Dentist' }).click()
    await waitForMessage(page, 'user-took-control')
    await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible()
  })

  test('falls back to the poster and a live-demo link when the demo cannot load', async ({ page }) => {
    await page.route('**/demo/**', (route) => route.abort())
    await page.goto('/')
    await page.locator('#demo').scrollIntoViewIfNeeded()

    // READY_TIMEOUT_MS is 8s; allow headroom.
    await expect(page.getByRole('link', { name: 'Open the live demo' })).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('iframe[title="Interactive Planify demo"]')).toHaveCount(0)
    await expect(page.getByAltText(/Planify with events from several accounts/)).toBeVisible()
  })
})

for (const device of [{ name: 'phone', width: 390, height: 844 }, { name: 'small phone', width: 320, height: 568 }, { name: 'tablet', width: 768, height: 1024 }]) {
  test.describe(`Landing demo on a ${device.name}`, () => {
    test.use({ viewport: { width: device.width, height: device.height }, hasTouch: true })

    test('shows the app in the size of the frame and is usable after a tap', async ({ page }) => {
      await recordDemoMessages(page)
      await page.goto('/')
      await page.locator('#demo').scrollIntoViewIfNeeded()
      await waitForMessage(page, 'ready')

      const iframe = page.locator('iframe[title="Interactive Planify demo"]')
      const demo = page.frameLocator('iframe[title="Interactive Planify demo"]')
      const box = (await iframe.boundingBox())!
      const inside = await demo.locator('body').evaluate(() => ({ width: window.innerWidth, sideways: document.documentElement.scrollWidth - window.innerWidth }))

      expect(Math.abs(inside.width - box.width)).toBeLessThanOrEqual(1)
      expect(inside.sideways).toBeLessThanOrEqual(0)
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(device.width)
      expect(box.height + 64 + 50).toBeLessThanOrEqual(device.height)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
      await expect(demo.getByTestId('home-date')).toBeVisible()

      await page.getByRole('button', { name: 'Tap to try it' }).tap()
      await demo.getByRole('button', { name: 'Open menu' }).tap()
      await demo.getByRole('complementary').getByRole('button', { name: 'Calendar', exact: true }).tap()
      await expect(demo.getByRole('heading', { name: 'Calendar' })).toBeVisible()

      await page.getByRole('button', { name: 'Done' }).tap()
      await expect(page.getByRole('button', { name: 'Tap to try it' })).toBeVisible()
      expect((await demoMessages(page)).filter((m) => m.type.startsWith('step') || m.type === 'error')).toEqual([])
    })
  })
}
