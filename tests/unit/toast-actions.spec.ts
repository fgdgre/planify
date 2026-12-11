import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

await vi.hoisted(async () => {
  const vue = await import('vue')
  const pinia = await import('pinia')
  Object.assign(globalThis, { ref: vue.ref, computed: vue.computed, defineStore: pinia.defineStore })
})

import SupaToast from '@shared/ui/toast/SupaToast.vue'
import { useToastStore } from '@shared/lib/toast/stores/toast'
import { SUCCESS_NOTIFICATION_DURATION, UNDO_NOTIFICATION_DURATION } from '@shared/lib/toast'

const ButtonStub = {
  emits: ['click'],
  template: '<button v-bind="$attrs" @click="$emit(\'click\', $event)"><slot /></button>',
}

const mountToast = (props: Record<string, unknown>) =>
  mount(SupaToast, {
    props: { title: 'Note unlinked', closable: false, ...props },
    global: { stubs: { SupaIcon: true, SupaProgress: true, SupaButton: ButtonStub } },
  })

describe('toast actions', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('keeps the actions and a longer duration on a success toast', () => {
    const store = useToastStore()
    const onClick = vi.fn()

    store.showSuccessToast({ title: 'Note unlinked', actions: [{ label: 'Undo', onClick }], duration: UNDO_NOTIFICATION_DURATION })
    store.showSuccessToast({ title: 'Saved' })

    expect(store.toasts[0]).toMatchObject({ actions: [{ label: 'Undo', onClick }], duration: UNDO_NOTIFICATION_DURATION })
    expect(store.toasts[1]).toMatchObject({ actions: undefined, duration: SUCCESS_NOTIFICATION_DURATION })
  })

  it('runs the action and closes the toast when an action button is clicked', async () => {
    const onClick = vi.fn()
    const wrapper = mountToast({ actions: [{ label: 'Undo', onClick }] })

    const button = wrapper.find('[data-testid="toast-action"]')
    expect(button.text()).toBe('Undo')

    await button.trigger('click')

    expect(onClick).toHaveBeenCalledOnce()
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('renders no action row without actions', () => {
    const wrapper = mountToast({})

    expect(wrapper.find('[data-testid="toast-action"]').exists()).toBe(false)
  })
})
