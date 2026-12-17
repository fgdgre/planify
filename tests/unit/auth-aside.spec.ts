import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import AuthAside from '@features/auth/components/AuthAside.vue'

const SupaIcon = defineComponent({ props: { name: String }, setup: (props) => () => h('i', { 'data-icon': props.name }) })

const mountAside = () =>
  mount(AuthAside, {
    props: { title: 'Your schedule, unified', text: 'One calendar for every account.' },
    global: { stubs: { SupaIcon } },
  })

describe('AuthAside', () => {
  it('shows the heading and the lead text it is given', () => {
    const aside = mountAside()

    expect(aside.find('h2').text()).toBe('Your schedule, unified')
    expect(aside.text()).toContain('One calendar for every account.')
  })

  it('lists what Planify offers today, each with an icon', () => {
    const items = mountAside().findAll('li')

    expect(items.map((item) => item.text())).toEqual([
      'Up to 3 Google accounts on one calendar',
      'Notes inside every meeting',
      'One feed of invites and changes',
      'Only you can see your data',
      'Free, with no paid plan',
    ])
    expect(items.every((item) => item.find('[data-icon]').exists())).toBe(true)
  })

  it('makes no claim about a trial, a card, a user count or AI', () => {
    expect(mountAside().text()).not.toMatch(/trial|credit card|thousands|\bAI\b/i)
  })

  it('is hidden below the two-column breakpoint', () => {
    expect(mountAside().classes()).toEqual(expect.arrayContaining(['hidden', 'lg:flex']))
  })
})
