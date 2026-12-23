import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'

vi.mock('@features/landing/composables/useReveal', () => ({ useReveal: () => ref(true) }))
vi.mock('@shared/lib/analytics', () => ({ trackSection: () => ({}), trackClick: () => ({}) }))

import LandingComingSoon from '@features/landing/components/LandingComingSoon.vue'
import LandingStrengths from '@features/landing/components/LandingStrengths.vue'

const NuxtLink = defineComponent({
  props: { to: String },
  setup: (props, { slots }) => () => h('a', { href: props.to }, slots.default?.()),
})

const textOf = (section: typeof LandingStrengths | typeof LandingComingSoon) =>
  mount(section, { global: { stubs: { NuxtLink } } }).text()

describe('Telegram reminders on the landing', () => {
  it('are not listed as coming soon', () => {
    expect(textOf(LandingComingSoon)).not.toMatch(/telegram/i)
  })

  it('has its own card, which says that Telegram is the only channel now', () => {
    expect(textOf(LandingStrengths)).toContain('Notifications to stay on track')
    expect(textOf(LandingStrengths)).toContain('* Telegram for now.')
  })

  it('are listed with what works today', () => {
    expect(textOf(LandingStrengths)).toMatch(/telegram/i)
  })

  it.each([
    'app/pages/index.vue',
    'app/pages/features/calendar-change-notifications.vue',
    'public/llms.txt',
  ])('are mentioned in %s', (file) => {
    expect(readFileSync(file, 'utf8')).toMatch(/telegram/i)
  })
})
