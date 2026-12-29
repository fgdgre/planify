<script setup lang="ts">
import { useEscape } from '@shared/lib/escape'
import * as sidebarStyles from './sidebar'

const isOpen = defineModel<boolean>()

const props = withDefaults(
  defineProps<{
    overlay?: boolean
    clearOverlay?: boolean
    withCloseButton?: boolean
    testId?: string
    position?: 'left' | 'right'
    theme?: 'white' | 'black' | 'panel'
    preventClose?: boolean
    toggleFixedButton?: boolean
    noPadding?: boolean
    ui?: {
      title?: string
      mainContent?: string
      footer?: string
      closeButton?: string
      wrapper?: string
    }
  }>(),
  {
    position: 'left',
    overlay: true,
    theme: 'white',
  }
)

defineEmits<{
  'update:modelValue': [boolean]
}>()

useEscape(() => Boolean(isOpen.value), () => {
  if (!props.preventClose) isOpen.value = false
})

const scrollBelow = (event: WheelEvent) => {
  const below = document.elementsFromPoint(event.clientX, event.clientY).find((element) => element !== event.currentTarget)
  for (let element: Element | null | undefined = below; element; element = element.parentElement) {
    if (element.scrollHeight > element.clientHeight && /(auto|scroll)/.test(getComputedStyle(element).overflowY)) {
      element.scrollTop += event.deltaY
      return
    }
  }
}

let openedFrom: HTMLElement | null = null
watch(isOpen, (open, wasOpen) => {
  if (open) openedFrom = document.activeElement as HTMLElement | null
  else if (wasOpen) openedFrom?.focus?.({ preventScroll: true })
}, { flush: 'sync' })

watchEffect(() => {
  if (isOpen.value) {
    document.querySelector('html')?.classList.add('overflow-hidden')
  } else {
    document.querySelector('html')?.classList.remove('overflow-hidden')
  }
})
</script>

<template>
  <div
    v-if="overlay && isOpen"
    :class="[sidebarStyles.overlay({ clear: clearOverlay })]"
    :data-testid="testId ? testId + '-overlay' : 'sidebar-overlay'"
    :data-panel-overlay="clearOverlay ? '' : undefined"
    @wheel.passive="(event) => clearOverlay && scrollBelow(event)"
    @click="preventClose ? '' : (isOpen = false)"
  />

  <aside
    ref="sidebar"
    :inert="!isOpen"
    :class="[sidebarStyles.wrapper({ open: isOpen, position, theme, class: ['transition-sidebar', ui?.wrapper] })]"
    :data-testid="testId || 'supa-sidebar'"
  >
    <div
      v-if="$slots.title || withCloseButton"
      :class="[sidebarStyles.title({ theme, class: ui?.title })]"
      :data-testid="testId ? testId + '-title-wrapper' : 'sidebar-title-wrapper'"
    >
      <div
        v-if="$slots.title"
        class="flex h-full w-full items-center"
        :data-testid="testId ? testId + '-title' : 'sidebar-title'"
      >
        <slot name="title" />
      </div>

      <SupaButton
        v-if="withCloseButton"
        :data-testid="testId ? testId + '-close-button' : 'sidebar-close-button'"
        icon="heroicons:x-mark"
        :ui="{ icon: `${theme === 'black' ? 'text-sidebar-foreground' : 'text-foreground'} size-5 ${ui?.closeButton}` }"
        variant="transparent"
        @click="isOpen = false"
      />
    </div>

    <div
      v-if="$slots.content"
      :data-testid="testId ? testId + '-main-content-wrapper' : 'sidebar-main-content-wrapper'"
      :class="[sidebarStyles.mainContent({ noPadding, class: ['relative', ui?.mainContent] })]"
    >
      <slot name="content" />
    </div>

    <div
      v-if="$slots.footer"
      :data-testid="testId ? testId + '-footer-wrapper' : 'sidebar-footer-wrapper'"
      :class="[sidebarStyles.footerWrapper({ self: !!$slots.content, class: ui?.footer })]"
    >
      <div :class="[sidebarStyles.footer()]">
        <slot name="footer" />
      </div>
    </div>
  </aside>
</template>

<style scoped>
.transition-sidebar {
  transition: all 0.25s ease;
}
</style>
