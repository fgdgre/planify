import { defineComponent, h } from 'vue'

export const formStubs = {
  SupaButton: defineComponent({
    props: { disabled: Boolean, loading: Boolean, testId: String },
    emits: ['click'],
    setup: (props, { slots, emit }) => () =>
      h(
        'button',
        {
          type: 'button',
          disabled: props.disabled || props.loading,
          'data-testid': props.testId,
          onClick: (event: Event) => emit('click', event),
        },
        slots.default?.(),
      ),
  }),
  SupaTextarea: defineComponent({
    props: { modelValue: String, errorMessage: String, placeholder: String, disabled: Boolean, label: String },
    emits: ['update:modelValue'],
    setup: (props, { emit }) => () =>
      h('div', [
        props.label ? h('label', { for: 'stub-textarea' }, props.label) : null,
        h('textarea', {
          id: 'stub-textarea',
          value: props.modelValue,
          placeholder: props.placeholder,
          disabled: props.disabled,
          onInput: (event: Event) => emit('update:modelValue', (event.target as HTMLTextAreaElement).value),
        }),
        props.errorMessage ? h('p', { 'data-testid': 'field-error' }, props.errorMessage) : null,
      ]),
  }),
  SupaSegmented: defineComponent({
    props: { modelValue: String, options: { type: Array<{ value: string; label: string }>, default: () => [] } },
    emits: ['update:modelValue'],
    setup: (props, { emit }) => () =>
      h(
        'div',
        props.options.map((option) =>
          h(
            'button',
            {
              type: 'button',
              'data-option': option.value,
              'aria-selected': props.modelValue === option.value,
              onClick: () => emit('update:modelValue', option.value),
            },
            option.label,
          ),
        ),
      ),
  }),
  SupaCheckbox: defineComponent({
    props: { modelValue: Boolean, label: String },
    emits: ['update:modelValue'],
    setup: (props, { emit }) => () =>
      h('label', [
        h('input', {
          type: 'checkbox',
          checked: props.modelValue,
          onChange: (event: Event) => emit('update:modelValue', (event.target as HTMLInputElement).checked),
        }),
        props.label,
      ]),
  }),
  SupaInlineAlert: defineComponent({
    props: { message: String },
    setup: (props) => () => h('div', props.message),
  }),
}
