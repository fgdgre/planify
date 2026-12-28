import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { TRACKED_ELEMENTS, TRACKED_SECTIONS } from '@shared/lib/analytics/config'
import { TOUR_STEPS } from '@shared/api/demo/director-protocol'
import { demoSteps } from '@features/landing/demo-steps'

vi.stubGlobal('ref', ref)
vi.stubGlobal('computed', computed)
vi.mock('@shared/lib/analytics', () => ({
  trackSection: (name: string) => ({ 'data-track-section': name }),
  trackClick: (name: string) => ({ 'data-track': name }),
}))

const { default: LandingAssistant } = await import('@features/landing/components/LandingAssistant.vue')
const { default: LandingFit } = await import('@features/landing/components/LandingFit.vue')
const { default: LandingFreeTime } = await import('@features/landing/components/LandingFreeTime.vue')
const { default: LandingPrivacy } = await import('@features/landing/components/LandingPrivacy.vue')

const NuxtLink = defineComponent({
  props: { to: String },
  setup: (props, { slots }) => () => h('a', { href: props.to }, slots.default?.()),
})
const show = (section: typeof LandingPrivacy) => mount(section, { global: { stubs: { NuxtLink } } })

describe('the landing page', () => {
  it('has a text for every step of the tour', () => {
    expect(demoSteps.map(({ step }) => step)).toEqual([...TOUR_STEPS])
    TOUR_STEPS.forEach((step) => expect(TRACKED_SECTIONS).toContain(`demo_step_${step}`))
  })

  it('answers an example question on a click', async () => {
    const page = show(LandingAssistant)
    expect(page.text()).toContain('Ship the reporting export first')

    await page.findAll('button')[1]!.trigger('click')
    expect(page.text()).toContain('Before 11:00, from 13:30 to 14:00, and after 15:00.')
    expect(page.findAll('button')[1]!.attributes('aria-pressed')).toBe('true')
  })

  it('says how data is handled and links to the policy with a tracked click', () => {
    const page = show(LandingPrivacy)

    expect(page.findAll('h3').map((heading) => heading.text())).toEqual([
      'Nothing changes in Google',
      'Only you see your data',
      'No ads, no tracking cookies',
      'Gone when you say so',
    ])
    expect(page.get('a').attributes()).toMatchObject({ href: '/privacy-policy', 'data-track': 'security_privacy' })
    expect(TRACKED_ELEMENTS).toHaveProperty('security_privacy', 'link_click')
    expect(page.text()).not.toMatch(/bank|military|unhackable|100%|audited|certified|encrypted/i)
  })

  it('says that Planify is free today', () => {
    const texts = ['app/pages/index.vue', 'app/features/auth/components/AuthAside.vue', 'public/llms.txt', 'README.md'].map((file) => readFileSync(file, 'utf8'))

    texts.forEach((text) => expect(text).not.toMatch(/no paid plan/i))
    expect(texts[0]).toContain('Planify is free today')
  })

  it('also says when Planify does not fit', () => {
    expect(show(LandingFit).text()).toContain('you need Outlook or iCloud')
  })

  it('describes the drawing of the three calendars in words', () => {
    expect(show(LandingFreeTime).get('[role="img"]').attributes('aria-label')).toContain('At 14:00 one of them is taken')
  })
})
