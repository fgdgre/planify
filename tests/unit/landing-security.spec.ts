import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { TRACKED_ELEMENTS, TRACKED_SECTIONS } from '@shared/lib/analytics/config'

vi.mock('@features/landing/composables/useReveal', () => ({ useReveal: () => ref(true) }))
vi.mock('@shared/lib/analytics', () => ({
  trackSection: (name: string) => ({ 'data-track-section': name }),
  trackClick: (name: string) => ({ 'data-track': name }),
}))

import LandingSecurity from '@features/landing/components/LandingSecurity.vue'

const NuxtLink = defineComponent({
  props: { to: String },
  setup: (props, { slots }) => () => h('a', { href: props.to }, slots.default?.()),
})

const mountSection = () => mount(LandingSecurity, { global: { stubs: { NuxtLink } } })

describe('LandingSecurity', () => {
  it('is a tracked section that the page can link to', () => {
    const section = mountSection().find('section')

    expect(section.attributes('id')).toBe('security')
    expect(section.attributes('data-track-section')).toBe('security')
    expect(TRACKED_SECTIONS).toContain('security')
  })

  it('states four things about how data is protected', () => {
    const headings = mountSection().findAll('h3').map((heading) => heading.text())

    expect(headings).toEqual([
      'Only you see your data',
      'Your password stays with Google',
      'No ads, no tracking cookies',
      'Disconnect any time',
    ])
  })

  it('links to the privacy policy with a tracked click', () => {
    const link = mountSection().find('a')

    expect(link.attributes('href')).toBe('/privacy-policy')
    expect(link.attributes('data-track')).toBe('security_privacy')
    expect(TRACKED_ELEMENTS).toHaveProperty('security_privacy', 'link_click')
  })

  it('does not promise more than the app does', () => {
    expect(mountSection().text()).not.toMatch(/bank|military|unhackable|100%|audited|certified|encrypted/i)
  })
})
