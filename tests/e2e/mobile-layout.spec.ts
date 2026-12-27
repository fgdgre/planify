import { expect, test, type Page } from '@playwright/test'

const PAGES = [
  { path: '/demo', name: 'dashboard' },
  { path: '/demo/calendar', name: 'calendar' },
  { path: '/demo/notes', name: 'notes' },
  { path: '/demo/notifications', name: 'notifications' },
  { path: '/demo/settings', name: 'settings' },
]

const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
]

async function openPage(page: Page, path: string) {
  await page.goto(path)
  await expect(page.locator('main h1').first()).toBeVisible()
  await page.waitForLoadState('networkidle')
}

async function horizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
}

for (const viewport of VIEWPORTS) {
  test.describe(`${viewport.name} ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } })

    for (const { path, name } of PAGES) {
      test(`${name} fits the screen`, async ({ page }, testInfo) => {
        await openPage(page, path)
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
        await testInfo.attach(`${viewport.name}-${name}`, {
          body: await page.screenshot(),
          contentType: 'image/png',
        })
      })
    }
  })
}

test.describe('mobile menu', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('opens from the header and closes after navigating', async ({ page }) => {
    await openPage(page, '/demo/notes')

    const backdrop = page.getByTestId('mobile-menu-backdrop')
    await expect(backdrop).toBeHidden()

    await page.getByRole('button', { name: 'Open menu' }).click()
    await expect(backdrop).toBeVisible()

    await page.getByRole('complementary').getByRole('button', { name: 'Calendar', exact: true }).click()
    await expect(page).toHaveURL(/\/demo\/calendar/)
    await expect(backdrop).toBeHidden()
  })

  test('closes when the backdrop is tapped', async ({ page }) => {
    await openPage(page, '/demo/notes')

    await page.getByRole('button', { name: 'Open menu' }).click()
    const backdrop = page.getByTestId('mobile-menu-backdrop')
    await expect(backdrop).toBeVisible()

    await backdrop.click({ position: { x: 340, y: 400 } })
    await expect(backdrop).toBeHidden()
  })

  test('is not shown on desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await openPage(page, '/demo/notes')
    await expect(page.getByRole('button', { name: 'Open menu' })).toHaveCount(0)
  })
})

test.describe('mobile calendar', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })

  const shownDay = (page: Page) => page.locator('.sx__week-grid__date').first().innerText()

  async function swipe(page: Page, fromX: number, toX: number) {
    await page.locator('.sx__view-container').evaluate((element, [x0, x1]) => {
      const point = (x: number) => new Touch({ identifier: 1, target: element, clientX: x, clientY: 400 })
      const fire = (type: string, x: number, active: boolean) =>
        element.dispatchEvent(new TouchEvent(type, {
          bubbles: true,
          touches: active ? [point(x)] : [],
          changedTouches: [point(x)],
        }))
      fire('touchstart', x0, true)
      fire('touchmove', (x0 + x1) / 2, true)
      fire('touchmove', x1, true)
      fire('touchend', x1, false)
    }, [fromX, toX])
  }

  test('swiping the day view steps between days', async ({ page }) => {
    await openPage(page, '/demo/calendar')
    const today = await shownDay(page)

    await swipe(page, 300, 80)
    await expect.poll(() => shownDay(page)).not.toBe(today)

    await swipe(page, 80, 300)
    await expect.poll(() => shownDay(page)).toBe(today)
  })

  test('offers a list view', async ({ page }) => {
    await openPage(page, '/demo/calendar')

    await page.locator('.sx__view-selection-selected-item').click()
    await page.locator('.sx__view-selection-item', { hasText: 'List' }).click()

    await expect(page.locator('.sx__list-event').first()).toBeVisible()
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
  })
})

test.describe('phone details', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('notifications use the full width of their card', async ({ page }) => {
    await openPage(page, '/demo/notifications')
    const rows = page.getByTestId('notification-row')
    await expect(rows.first()).toBeVisible()

    const gaps = await rows.evaluateAll((items) =>
      items.map((item) => {
        const time = item.querySelector('[data-testid="notification-type"]')!.nextElementSibling!
        return Math.round(item.getBoundingClientRect().right - time.getBoundingClientRect().right)
      }),
    )
    expect(Math.max(...gaps)).toBeLessThanOrEqual(16)

    const dot = page.getByRole('button', { name: /^Mark as read/ }).first()
    const before = await page.getByRole('button', { name: /^Mark as read/ }).count()
    await dot.click()
    await expect(page.getByRole('button', { name: /^Mark as read/ })).toHaveCount(before - 1)
    await expect(page).toHaveURL(/\/demo\/notifications\/?$/)
  })

  test('the event panel covers the screen, so nothing dark is behind it', async ({ page }) => {
    await openPage(page, '/demo/notifications')
    await page.getByTestId('notification-row').filter({ hasText: 'Yoga class' }).getByText('Yoga class').click()
    await expect(page.getByTestId('event-cancelled')).toBeVisible()
    await expect(page.getByTestId('sidebar-overlay')).toHaveCount(0)
  })
})

test('on a wide screen the page behind the event panel is dark and a click closes the panel', async ({ page }) => {
  await openPage(page, '/demo/notifications')
  await page.getByTestId('notification-row').filter({ hasText: 'Yoga class' }).getByText('Yoga class').click()
  await expect(page.getByTestId('event-cancelled')).toBeVisible()
  await page.getByTestId('sidebar-overlay').click({ position: { x: 400, y: 400 } })
  await expect(page.getByTestId('sidebar-overlay')).toHaveCount(0)
})

test('the calendar knows itself when the address ends with a slash', async ({ page }) => {
  await page.goto('/demo/calendar/?eventId=00000000-0000-4000-8000-e00000000018')
  await expect(page.getByTestId('event-dismiss')).toBeVisible()
  await expect(page.getByTestId('event-more')).toHaveCount(0)
})
