<script setup lang="ts">
import { useTourTarget } from '@shared/api/demo'
import { MOBILE_MEDIA_QUERY } from '@shared/constants/breakpoints'

const isOpen = defineModel<boolean>()

const submitButton = useTemplateRef('submitButton')
useTourTarget('sidebarSubmit', submitButton)

const props = withDefaults(
  defineProps<{
    title?: string
    mainTitle?: string
    mainSubtitle?: string
    expanded?: boolean
    loading?: boolean
    loadingText?: string
    showFooter?: boolean
    submitLabel?: string
    cancelLabel?: string
    saving?: boolean
    preventClose?: boolean
    clearOverlay?: boolean
    compactWrapperClass?: string
    expandedWrapperClass?: string
    mainClass?: string
    contextClass?: string
    compactClass?: string
    /** Fixed width of the right context column when expanded. Defaults to 350px. */
    contextWidth?: string
  }>(),
  {
    loadingText: 'Loading...',
    submitLabel: 'Save',
    cancelLabel: 'Cancel',
    compactWrapperClass: 'w-[520px] max-w-[calc(100vw-48px)]',
    expandedWrapperClass: 'w-[80vw] max-w-[80vw]',
    mainClass: '',
    contextClass: '',
    compactClass: '',
    contextWidth: '350px',
  }
)

defineEmits<{
  submit: []
  cancel: []
}>()

const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
const isSplit = computed(() => Boolean(props.expanded) && !isMobile.value)
const columns = computed(() => (isSplit.value ? { gridTemplateColumns: `minmax(0, 1fr) ${props.contextWidth}` } : {}))
</script>

<template>
  <SupaSidebar
    v-model="isOpen"
    position="right"
    theme="white"
    :overlay="!isMobile"
    :clear-overlay="clearOverlay"
    no-padding
    :prevent-close="preventClose"
    :ui="{
      wrapper: isMobile ? 'w-full max-w-full' : expanded ? expandedWrapperClass : compactWrapperClass,
      mainContent: 'w-full p-0',
      title: 'h-16 border-b border-border p-0',
      footer: isMobile ? 'h-min flex-0' : 'h-min flex-0 px-4',
    }"
  >
    <template #title>
      <div class="h-full w-full" :class="isSplit ? 'grid' : 'flex'" :style="columns">
        <div
          v-if="expanded"
          class="flex min-w-0 flex-1 items-center justify-between gap-3"
          :class="isSplit ? 'border-r border-border px-6' : 'pl-4'"
        >
          <slot name="main-leading" />
          <div class="min-w-0 flex-1" data-testid="split-sidebar-main-title">
            <p class="truncate text-sm font-medium text-foreground">{{ mainTitle }}</p>
            <p v-if="mainSubtitle" class="truncate text-xs text-placeholder">{{ mainSubtitle }}</p>
          </div>
          <slot name="main-actions" />
        </div>

        <div
          class="flex min-w-0 items-center justify-between gap-3 pr-3"
          data-testid="split-sidebar-context-header"
          :class="isSplit ? 'bg-placeholder/5 pl-6' : expanded ? 'shrink-0' : isMobile ? 'flex-1 pl-4' : 'flex-1 pl-6'"
        >
          <p v-if="isSplit || !expanded" class="truncate text-sm font-medium text-foreground">{{ title }}</p>
          <div class="ml-auto flex shrink-0 items-center">
            <slot v-if="isSplit || !expanded" name="context-actions" />
            <SupaButton
              data-testid="sidebar-close-button"
              icon="heroicons:x-mark"
              :ui="{ button: 'px-2', icon: 'size-5 text-foreground' }"
              variant="transparent"
              aria-label="Close"
              @click="isOpen = false"
            />
          </div>
        </div>
      </div>
    </template>

    <template #content>
      <div v-if="loading" class="flex h-full items-center justify-center text-sm text-placeholder">
        {{ loadingText }}
      </div>

      <div
        v-else
        class="h-full overflow-hidden border-b border-border"
        :class="isSplit ? 'grid' : 'flex flex-col'"
        :style="columns"
      >
        <section
          v-if="expanded"
          class="flex min-w-0 flex-col gap-4 overflow-hidden border-border"
          :class="[isMobile ? 'flex-1 border-b p-4' : 'border-r p-6', mainClass]"
        >
          <slot name="main" />
        </section>

        <section
          class="flex min-w-0 flex-col overflow-y-auto"
          :class="expanded
            ? ['bg-placeholder/5', isMobile ? 'max-h-[40%] shrink-0 p-4' : 'p-6', contextClass]
            : ['flex-1', isMobile ? 'p-4' : 'p-6', compactClass]"
        >
          <div v-if="expanded && isMobile" class="mb-3 flex items-center justify-between gap-3">
            <p class="truncate text-sm font-medium text-foreground">{{ title }}</p>
            <slot name="context-actions" />
          </div>
          <slot name="context" />
        </section>
      </div>
    </template>

    <template v-if="showFooter || $slots.footer" #footer>
      <slot name="footer">
        <div class="flex w-full justify-end gap-2">
          <SupaButton ref="submitButton" color="primary" :loading="saving" @click="$emit('submit')">
            {{ submitLabel }}
          </SupaButton>
          <SupaButton variant="transparent" @click="$emit('cancel')">
            {{ cancelLabel }}
          </SupaButton>
        </div>
      </slot>
    </template>
  </SupaSidebar>
</template>
