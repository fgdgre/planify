<script setup lang="ts">
const title = defineModel<string>('title', { required: true })
const content = defineModel<string>('content', { required: true })

defineProps<{ titleError?: string; readonly?: boolean; autoFocus?: boolean }>()

const text = useTemplateRef('text')
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto scrollbar-thin scrollbar-muted">
    <SupaPageTitle
      v-model="title"
      label="Note title"
      placeholder="Untitled note"
      size="lg"
      :readonly="readonly"
      :error-message="titleError"
      :auto-focus="autoFocus"
      @next="text?.focus()"
    />

    <SupaRichTextarea
      ref="text"
      v-model="content"
      page
      label="Note text"
      placeholder="Write here. Start a line with ## for a heading or - for a list, and select text to format it."
      :readonly="readonly"
      :ui="{ wrapper: 'flex-1' }"
    />
  </div>
</template>
