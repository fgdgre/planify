import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { formStubs } from './helpers/form-stubs'

const names = ref<Record<string, string>>({})
const loading = ref(false)
const save = vi.fn()

vi.mock('@features/settings/composables/account-names', () => ({
  useAccountNames: () => ({
    nameOf: (account: { id: string; display_name: string | null }) => names.value[account.id] ?? account.display_name ?? '',
    save,
    loading,
  }),
}))

import AccountNameField from '@features/settings/components/AccountNameField.vue'

const ACCOUNT = { id: 'acc-1', email: 'me@work.test', display_name: 'Google Name' }

const SupaInput = defineComponent({
  props: { modelValue: String, label: String, placeholder: String, disabled: Boolean, testId: String },
  emits: ['update:modelValue'],
  setup: (props, { emit }) => () =>
    h('label', [
      props.label,
      h('input', {
        'data-testid': props.testId,
        value: props.modelValue,
        disabled: props.disabled,
        onInput: (event: Event) => emit('update:modelValue', (event.target as HTMLInputElement).value),
      }),
    ]),
})

const mountField = () => mount(AccountNameField, { props: { account: ACCOUNT as never }, global: { stubs: { ...formStubs, SupaInput } } })
const input = (field: ReturnType<typeof mountField>) => field.get<HTMLInputElement>('[data-testid="account-name-acc-1"]')
const saveButton = (field: ReturnType<typeof mountField>) => field.find('[data-testid="account-name-save-acc-1"]')

beforeEach(() => {
  names.value = {}
  loading.value = false
  save.mockReset().mockResolvedValue(undefined)
})

describe('AccountNameField', () => {
  it('starts with the name in use and has nothing to save', () => {
    const field = mountField()

    expect(input(field).element.value).toBe('Google Name')
    expect(saveButton(field).exists()).toBe(false)
  })

  it('shows the saved name once the preferences arrive', async () => {
    const field = mountField()
    names.value = { 'acc-1': 'Work' }
    await nextTick()

    expect(input(field).element.value).toBe('Work')
  })

  it('offers to save a changed name and saves it', async () => {
    const field = mountField()
    await input(field).setValue('Work')
    expect(saveButton(field).exists()).toBe(true)

    await field.get('form').trigger('submit')
    expect(save).toHaveBeenCalledWith(ACCOUNT, 'Work')
  })

  it('shows the Google name again after the field was cleared', async () => {
    const field = mountField()
    await input(field).setValue('')
    await field.get('form').trigger('submit')
    await nextTick()

    expect(input(field).element.value).toBe('Google Name')
  })
})
