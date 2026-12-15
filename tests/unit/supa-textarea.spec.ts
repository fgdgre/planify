import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { onMounted, useTemplateRef } from 'vue'
import SupaTextarea from '@shared/ui/textarea/SupaTextarea.vue'

describe('SupaTextarea', () => {
  beforeEach(() => {
    vi.stubGlobal('onMounted', onMounted)
    vi.stubGlobal('useTemplateRef', useTemplateRef)
  })

  it('ties its label to the field', () => {
    const field = mount(SupaTextarea, { props: { label: 'Your message' } })

    expect(field.find('label').text()).toContain('Your message')
    expect(field.find('label').attributes('for')).toBe(field.find('textarea').attributes('id'))
  })

  it('applies the label style it is given, so a label can be kept for screen readers only', () => {
    const field = mount(SupaTextarea, { props: { label: 'Your message', ui: { label: 'sr-only' } } })

    expect(field.find('label').classes()).toContain('sr-only')
  })
})
