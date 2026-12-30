import { expect, test } from '@playwright/test'

test.describe('finding things by person', () => {
  test('a person from the search filters the calendar and shows all days as a list', async ({ page }) => {
    await page.goto('/demo/calendar')
    await page.getByTestId('calendar-search').fill('jordan')
    await page.getByTestId('search-suggestions').getByRole('button', { name: /Jordan Lee/ }).click()

    await expect(page.getByTestId('filter-count')).toContainText('in these days')
    await expect(page.locator('.sx__event.is-search-dim').first()).toBeAttached()

    await page.getByTestId('results-list').click()
    await expect(page.getByTestId('calendar-result').filter({ hasText: 'Studio workshop' })).toBeVisible()
    await expect(page.getByTestId('calendar-result').filter({ hasText: 'Dentist' })).toHaveCount(0)

    await page.getByTestId('filters-clear').click()
    await expect(page.getByTestId('calendar-results')).toHaveCount(0)
    await expect(page.locator('.sx__event.is-search-dim')).toHaveCount(0)
  })

  test('says which filter to remove when nothing is left', async ({ page }) => {
    await page.goto('/demo/calendar')
    await page.getByTestId('calendar-search').fill('dentist')
    await page.getByTestId('results-list').click()
    await page.getByTestId('filter-kind').click()
    await page.getByRole('menuitem', { name: /^Cancelled/ }).click()

    const results = page.getByTestId('calendar-results')
    await expect(results).toContainText('No event matches all of this.')
    await results.getByRole('button', { name: 'More' }).click()
    await expect(page.getByTestId('calendar-result')).toHaveCount(1)
  })

  test('the event leads to all events of a guest', async ({ page }) => {
    await page.goto('/demo/calendar')
    await page.getByTestId('calendar-search').fill('workshop')
    await page.getByTestId('results-list').click()
    await page.getByTestId('calendar-result').click()

    await expect(page.getByTestId('event-own-answer')).toContainText('You have not answered')
    await page.getByTestId('event-person').filter({ hasText: 'Sam Rivera' }).click()
    await expect(page.getByTestId('calendar-result').filter({ hasText: 'Lunch with Sam' })).toBeVisible()
  })
})

test('a note opens beside its event', async ({ page }) => {
  await page.goto('/demo/calendar')
  await page.getByTestId('calendar-search').fill('client call')
  await page.getByTestId('results-list').click()
  await page.getByTestId('calendar-result').click()
  await page.getByTestId('event-note-tile').click()

  await expect(page.getByRole('textbox', { name: 'Note title' }).first()).toHaveValue('Client call: Q4 scope')
  await expect(page.getByTestId('event-when')).toBeVisible()
})

test('an own event can be copied', async ({ page }) => {
  await page.goto('/demo/calendar')
  await page.getByTestId('calendar-search').fill('weekly retro')
  await page.getByTestId('results-list').click()
  await page.getByTestId('calendar-result').click()
  await page.getByTestId('event-more').click()
  await page.getByText('Duplicate').click()

  await expect(page.getByRole('textbox', { name: 'Event title' })).toHaveValue('Weekly retro')
  await page.getByTestId('supa-button').filter({ hasText: 'Create event' }).click()
  await expect(page.getByTestId('calendar-result')).toHaveCount(2)
})

test('notes have groups, and filters find them by person', async ({ page }) => {
  await page.goto('/demo/notes')
  await expect(page.getByTestId('note-group').filter({ hasText: 'On their own' }).getByTestId('note-card')).toHaveCount(3)

  await page.getByTestId('notes-search').fill('jordan')
  await expect(page.getByTestId('note-card').filter({ hasText: 'Groceries' })).toHaveCount(0)
  await expect(page.getByTestId('note-card').filter({ hasText: 'Client call: Q4 scope' })).toBeVisible()
})

test('notifications show their type, what waits for me, and can be filtered', async ({ page }) => {
  await page.goto('/demo/notifications')
  const rows = page.getByTestId('notification-row')
  const workshop = rows.filter({ hasText: 'Studio workshop' })
  await expect(workshop).toHaveCount(1)
  await expect(workshop.getByTestId('notification-type')).toHaveText('Invitation')
  await expect(workshop.getByTestId('notification-needed')).toHaveText('Not answered')

  await page.getByTestId('notifications-type').click()
  await page.getByRole('menuitem', { name: 'Cancelled events' }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('Yoga class')

  await page.getByRole('button', { name: 'Clear Type', exact: true }).click()
  await expect(page.getByRole('menuitem')).toHaveCount(0)
  await expect(workshop).toHaveCount(1)

  await page.getByTestId('notifications-status').click()
  await page.getByRole('menuitem', { name: /^Waiting for you/ }).click()
  await expect(rows.getByTestId('notification-needed')).toHaveCount(await rows.count())
  await expect(workshop).toHaveCount(1)
})

for (const width of [1440, 768, 390]) {
  test(`only the page content scrolls, and the header is one line with the logo, at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const path of ['', '/calendar', '/notes', '/notifications', '/settings']) {
      await page.goto(`/demo${path}`)
      await expect(page.getByTestId('page-header')).toBeVisible()
      await page.waitForLoadState('networkidle')
      expect(await page.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth]), path).toEqual([0, 0])
      expect((await page.getByTestId('page-header').boundingBox())!.height, path).toBe(64)
      expect((await page.locator('[data-testid="supa-app-sidebar"] > div').first().boundingBox())!.height, path).toBe(64)
    }
  })
}

test('the buttons for changed colors move nothing', async ({ page }) => {
  await page.goto('/demo/settings')
  const next = page.locator('#date-and-time')
  const colors = page.locator('[data-testid^="color-source-"]').first()
  await expect(colors).toBeVisible()
  const top = () => next.evaluate((node) => (node as HTMLElement).offsetTop)
  const before = await top()

  await colors.locator('input[type="radio"]').last().check({ force: true })
  await expect(page.getByTestId('colors-save')).toBeVisible()
  await expect(page.getByTestId('colors-alike')).toBeVisible()
  expect(await top()).toBe(before)

  await page.getByTestId('colors-discard').click()
  await expect(page.getByTestId('colors-save')).toHaveCount(0)
  expect(await top()).toBe(before)
})

test('the clock changes everywhere at once', async ({ page }) => {
  await page.goto('/demo/settings')
  await page.getByTestId('clock-24h').click()
  await expect(page.getByTestId('clock-example')).toHaveText('14:30')
  await page.getByTestId('clock-12h').click()
  await expect(page.getByTestId('clock-example')).toHaveText('2:30 PM')

  await page.getByTestId('supa-app-sidebar').hover()
  await page.getByTestId('supa-app-sidebar').getByText('Calendar', { exact: true }).click()
  await expect(page.locator('.sx__week-grid__hour-text').filter({ hasText: /AM/ }).first()).toBeAttached()
})

test('the start times on Home follow the clock and stay on one line', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/demo/settings')
  await page.getByTestId('clock-12h').click()
  await expect(page.getByTestId('clock-example')).toHaveText('2:30 PM')

  await page.goto('/demo')
  const starts = page.getByTestId('home-event-start').filter({ hasText: /^\d{1,2}:\d{2} [AP]M$/ })
  await expect(starts.first()).toBeVisible()
  await expect(page.getByTestId('home-event-start').filter({ hasText: /^\d{2}:\d{2}$/ })).toHaveCount(0)

  const textLeft = (el: Element) => {
    const text = document.createRange()
    text.selectNodeContents(el)
    return Math.round(text.getBoundingClientRect().left)
  }
  const title = await page.getByTestId('home-event').first().getByRole('button').first().evaluate(textLeft)
  expect(await page.getByTestId('home-free').first().locator('span').first().evaluate(textLeft)).toBe(title)

  const longest = await starts.first().evaluate((el) => {
    el.textContent = '12:58 AM'
    const text = document.createRange()
    text.selectNodeContents(el)
    return { lines: text.getClientRects().length, spare: el.clientWidth - text.getBoundingClientRect().width }
  })
  expect(longest.lines).toBe(1)
  expect(longest.spare).toBeGreaterThanOrEqual(0)
})

test('accounts keep their own colors, also with the same old color name', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/demo/calendar')
  const edge = (title: string) => page.locator('.sx__time-grid-event', { hasText: title }).first().evaluate((element) => getComputedStyle(element).borderLeftColor)
  await expect(page.locator('.sx__time-grid-event', { hasText: 'Client call' }).first()).toBeVisible()
  expect(await edge('Client call')).toBe('rgb(47, 120, 224)')
  expect(await edge('Design sync')).toBe('rgb(31, 154, 84)')
})

test('an opened event stands out in the calendar', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/demo/calendar')
  const event = (title: string) => page.locator('.sx__time-grid-event', { hasText: title }).first()
  await event('Client call').click()
  await expect(event('Client call')).toHaveClass(/is-selected/)
  await expect(event('Dentist')).toHaveClass(/is-beside/)
  await expect(event('Design sync')).not.toHaveClass(/is-beside/)

  await page.keyboard.press('Escape')
  await expect(page.locator('.sx__event:is(.is-selected, .is-beside)')).toHaveCount(0)
})

test('borders can be seen in the panel, and the menu of a note takes its color', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/demo/notes')
  await page.getByTestId('note-card').first().click()
  const menu = page.getByTestId('note-actions')
  await expect(menu).toBeVisible()
  const look = await menu.evaluate((element) => {
    const channels = (color: string) => color.match(/[\d.]+/g)!.slice(0, 3).map(Number)
    const light = (color: string) => {
      const [r, g, b] = channels(color).map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number]
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const panel = element.closest('aside')!
    const header = panel.querySelector('[data-testid="sidebar-title-wrapper"]')!
    return {
      menu: getComputedStyle(element).backgroundColor,
      contrast: (light(getComputedStyle(panel).backgroundColor) + 0.05) / (light(getComputedStyle(header).borderBottomColor) + 0.05),
    }
  })
  expect(look.menu).toBe('rgba(0, 0, 0, 0)')
  expect(look.contrast).toBeGreaterThan(1.45)
})
