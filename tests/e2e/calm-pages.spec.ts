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
    await page.getByTestId('filter-more').click()
    await page.getByRole('button', { name: /^Cancelled/ }).click()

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

  await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue('Client call: Q4 scope')
  await expect(page.getByTestId('event-when')).toBeVisible()
})

test('an own event can be copied', async ({ page }) => {
  await page.goto('/demo/calendar')
  await page.getByTestId('calendar-search').fill('weekly retro')
  await page.getByTestId('results-list').click()
  await page.getByTestId('calendar-result').click()
  await page.getByTestId('event-more').click()
  await page.getByText('Duplicate').click()

  await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue('Weekly retro')
  await page.getByTestId('supa-button').filter({ hasText: 'Create event' }).click()
  await expect(page.getByTestId('calendar-result')).toHaveCount(2)
})

test('notes have groups, and filters find them by person', async ({ page }) => {
  await page.goto('/demo/notes')
  await page.getByTestId('notes-tab-alone').click()
  await expect(page.getByTestId('note-card')).toHaveCount(3)

  await page.getByTestId('notes-tab-all').click()
  await page.getByTestId('notes-search').fill('jordan')
  await expect(page.getByTestId('note-card').filter({ hasText: 'Groceries' })).toHaveCount(0)
  await expect(page.getByTestId('note-card').filter({ hasText: 'Client call: Q4 scope' })).toBeVisible()
})

test('an invitation without an answer stands first', async ({ page }) => {
  await page.goto('/demo/notifications')
  await expect(page.getByTestId('notifications-needs-you').getByTestId('notification-row')).toContainText('Studio workshop')

  await page.getByTestId('notifications-filter-changes').click()
  await expect(page.getByTestId('notification-row')).toHaveCount(1)
  await expect(page.getByTestId('notification-row')).toContainText('Yoga class')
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
