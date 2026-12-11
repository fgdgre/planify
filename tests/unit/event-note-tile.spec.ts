import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import EventNoteTile from '@entities/calendar/components/EventNoteTile.vue'

const note = { id: 'n1', title: 'Studio demo checklist', content: '<p>Slides, click-through.</p>' }

const mountTile = (props: Record<string, unknown>) =>
  mount(EventNoteTile, {
    props: { note, ...props },
    global: { stubs: { SupaIcon: true, SupaRichText: { props: ['lineClamp'], template: '<div data-clamp :data-line-clamp="lineClamp" />' } } },
  })

describe('EventNoteTile', () => {
  it('opens the note editor on click when it does not expand inline', async () => {
    const wrapper = mountTile({ clickable: true })
    await wrapper.trigger('click')

    expect(wrapper.emitted('open')).toEqual([[note]])
  })

  it('expands to the full text on click and shows an edit button when it expands inline', async () => {
    const wrapper = mountTile({ clickable: true, expandInline: true })
    expect(wrapper.find('[data-clamp]').attributes('data-line-clamp')).toBe('3')

    await wrapper.trigger('click')

    expect(wrapper.emitted('open')).toBeUndefined()
    expect(wrapper.find('[data-clamp]').attributes('data-line-clamp')).toBeUndefined()
    expect(wrapper.attributes('aria-expanded')).toBe('true')

    await wrapper.find('[data-testid="event-note-edit"]').trigger('click')
    expect(wrapper.emitted('open')).toEqual([[note]])
    expect(wrapper.attributes('aria-expanded')).toBe('true')
  })

  it('does nothing on click when it is not clickable', async () => {
    const wrapper = mountTile({ expandInline: true })
    await wrapper.trigger('click')

    expect(wrapper.emitted('open')).toBeUndefined()
    expect(wrapper.find('[data-testid="event-note-edit"]').exists()).toBe(false)
  })
})
