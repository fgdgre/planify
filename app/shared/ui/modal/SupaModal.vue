<script setup lang="ts">
import { useEscape } from '@shared/lib/escape'
import * as modalVariants from './modal'

const props = defineProps<{
  title?: string
  fullscreen?: boolean
  icon?: string
  noWrap?: boolean
  showCloseButton?: boolean
  preventClose?: boolean
  scrollableContent?: boolean
  ui?: {
    wrapper?: string
    icon?: string
    titleWrapper?: string
    mainContent?: string
    actions?: string
    closeButton?: string
    backdrop?: string
  }
}>()

const emit = defineEmits<{
  close: []
}>()

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [contenteditable="true"], [tabindex="0"]'
const target = useTemplateRef<HTMLElement>('target')
let openedFrom: HTMLElement | null = null

useEscape(() => true, () => emit('close'))

const keepFocusInside = (event: KeyboardEvent) => {
  const fields = [...(target.value?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter((field) => field.offsetParent !== null)
  const [first, last] = [fields[0], fields.at(-1)]
  const active = document.activeElement
  const leaves = event.shiftKey ? active === first || active === target.value : active === last
  if (!first || !leaves) return

  event.preventDefault()
  ;(event.shiftKey ? last : first)?.focus()
}

onBeforeMount(() => {
  openedFrom = document.activeElement as HTMLElement | null
})

onMounted(() => {
  document.body.style.overflow = 'hidden'
  if (!target.value?.contains(document.activeElement)) target.value?.focus({ preventScroll: true })
})

onUnmounted(() => {
  openedFrom?.focus?.({ preventScroll: true })
  document.body.style.overflow = 'visible'
})
</script>

<template>
  <Teleport to="body">
    <div :class="[modalVariants.backdrop({ class: ui?.backdrop })]" test-id="supa-modal-backdrop" @click="$emit('close')" />

    <div
      ref="target"
      tabindex="-1"
      aria-modal="true"
      v-bind="$attrs"
      :class="[
        modalVariants.wrapper({ fullscreen, class: ui?.wrapper }),
        'outline-none',
      ]"
      @keydown.tab="keepFocusInside"
    >
      <SupaButton
        v-if="showCloseButton"
        icon="heroicons:x-mark"
        test-id="supa-modal-close-button"
        variant="transparent"
        :ui="{ button: `absolute top-[8px] right-[8px] ${ui?.closeButton}` }"
        @click="$emit('close')"
      />

      <div
        v-if="props.title || $slots.title"
        data-testid="supa-modal-header"
        :class="[modalVariants.wrapperTitle({ class: ui?.titleWrapper })]"
      >
        <slot name="title">
          <p>{{ title }}</p>
        </slot>
      </div>

      <div
        :class="[
          modalVariants.mainContent({
            scrollable: scrollableContent,
            smallModal: !fullscreen,
            fullscreen: fullscreen,
            class: ui?.mainContent,
          }),
        ]"
        data-testid="supa-modal-main-content"
      >
        <slot />
      </div>

      <div
        v-if="$slots.actions"
        data-testid="supa-modal-footer"
        :class="[modalVariants.footer({ class: ui?.actions })]"
      >
        <slot name="actions" />
      </div>
    </div>
  </Teleport>
</template>
