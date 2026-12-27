import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import EventNoteTile from '@entities/calendar/components/EventNoteTile.vue'

const note = { id: 'n1', title: 'Studio demo checklist', content: '<p>Slides, click-through.</p>' } as never

const mountTile = (props = {}) => mount(EventNoteTile, { props: { note, ...props }, global: { stubs: { SupaIcon: true, SupaRichText: true } } })

describe('EventNoteTile', () => {
  it('opens the note with a click or the keyboard, without another button', async () => {
    const tile = mountTile()
    await tile.trigger('click')
    await tile.trigger('keydown', { key: 'Enter' })

    expect(tile.emitted('open')).toEqual([[note], [note]])
    expect(tile.findAll('button')).toHaveLength(0)
  })

  it('shows which note is open beside the event', () => {
    expect(mountTile({ isOpen: true }).attributes('aria-current')).toBe('true')
    expect(mountTile().attributes('aria-current')).toBeUndefined()
  })
})
