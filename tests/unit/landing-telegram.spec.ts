import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

vi.mock('@shared/lib/analytics', () => ({ trackSection: () => ({}), trackClick: () => ({}) }))

import LandingReminders from '@features/landing/components/LandingReminders.vue'

describe('Telegram reminders on the landing', () => {
  it('have their own section, with the link and the note they bring', () => {
    const text = mount(LandingReminders).text()

    expect(text).toMatch(/Telegram sends you the time, the link and your own note/)
    expect(text).not.toMatch(/soon/i)
  })

  it.each([
    'app/pages/index.vue',
    'app/pages/features/calendar-change-notifications.vue',
    'public/llms.txt',
  ])('are mentioned in %s', (file) => {
    expect(readFileSync(file, 'utf8')).toMatch(/telegram/i)
  })
})
