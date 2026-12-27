<script setup lang="ts">
import type { Change } from '../helpers/to-change'

defineProps<{
  change: Change
  source?: { label: string; color: string }
  showAuthor?: boolean
}>()

defineEmits<{ open: []; read: [] }>()

const TONES = { info: 'text-primary-deep', gone: 'text-red-700', new: 'text-emerald-700' }
</script>

<template>
  <div class="flex items-start gap-1 border-t border-black/8 hover:bg-primary-soft/40">
    <button type="button" class="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-2.5 text-left" @click="$emit('open')">
      <SupaIcon :name="change.icon" :ui="{ icon: `mt-0.5 size-[18px] shrink-0 ${TONES[change.tone]}` }" />
      <span class="min-w-0">
        <span class="block text-[15px] leading-5 wrap-anywhere text-black" :class="change.isUnread && 'font-medium'">
          <component :is="change.isGone ? 's' : 'span'">{{ change.title }}</component>
          <template v-if="change.action">{{ ' ' }}<span class="font-normal text-black/60">{{ change.action }}</span></template>
        </span>
        <span class="block text-sm leading-5 text-black/60">
          <template v-if="change.before"><s>{{ change.before }}</s>{{ ' ' }}</template>
          <template v-if="change.when">{{ change.when }}, </template>
          <template v-if="showAuthor && change.repeats">{{ change.repeats }}, </template>
          <template v-if="showAuthor && change.author">{{ change.author }}, </template>
          <template v-if="source"><span class="mr-1 inline-block size-2 rounded-full" :style="{ backgroundColor: source.color }" />{{ source.label }}, </template>{{ change.ago }}
        </span>
      </span>
    </button>
    <slot />
    <button
      v-if="change.isUnread"
      type="button"
      class="mt-1.5 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-primary-deep hover:bg-primary-soft pointer-coarse:size-11 pointer-coarse:mt-0"
      :aria-label="`Mark as read: ${change.title}`"
      title="Mark as read"
      @click="$emit('read')"
    >
      <span class="size-2 rounded-full bg-primary-deep" />
    </button>
  </div>
</template>
