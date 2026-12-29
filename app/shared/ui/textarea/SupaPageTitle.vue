<script setup lang="ts">
import { useTextareaAutosize } from '@vueuse/core'
import { canAutoFocus } from '@shared/lib/auto-focus'

const props = defineProps<{
  label: string
  placeholder?: string
  errorMessage?: string
  readonly?: boolean
  autoFocus?: boolean
  size?: 'md' | 'lg'
}>()

const emit = defineEmits<{ next: [] }>()

const model = defineModel<string>({ required: true })
const errorId = useId()

const { textarea } = useTextareaAutosize({ input: model, styleProp: 'height' })

const setText = (event: Event) => {
  const field = event.target as HTMLTextAreaElement
  const text = field.value.replace(/\s*\n\s*/g, ' ')
  if (text !== field.value) field.value = text
  model.value = text
}

onMounted(() => {
  if (props.autoFocus && canAutoFocus()) textarea.value?.focus()
})
</script>

<template>
  <div class="w-full">
    <textarea
      ref="textarea"
      :value="model"
      rows="1"
      :aria-label="label"
      :aria-invalid="Boolean(errorMessage)"
      :aria-describedby="errorMessage ? errorId : undefined"
      :placeholder="placeholder"
      :readonly="readonly"
      class="block w-full resize-none overflow-hidden bg-transparent leading-tight font-semibold text-foreground outline-none placeholder:text-black/35"
      :class="size === 'lg' ? 'text-2xl' : 'text-xl'"
      @input="setText"
      @keydown.enter.prevent="emit('next')"
    />
    <p v-if="errorMessage" :id="errorId" class="mt-1.5 text-xs text-error" role="alert">{{ errorMessage }}</p>
  </div>
</template>
