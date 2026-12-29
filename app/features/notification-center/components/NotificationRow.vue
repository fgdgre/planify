<script setup lang="ts">
import type { Change } from '../helpers/to-change'

defineProps<{
  change: Change
  source?: { label: string; color: string }
  needed?: string
}>()

defineEmits<{ open: []; read: [] }>()
</script>

<template>
  <div class="relative flex items-center gap-2 px-3 transition-colors hover:bg-foreground/[0.03] tablet:px-4">
    <button type="button" class="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-3 text-left tablet:items-center" @click="$emit('open')">
      <span class="flex size-9 shrink-0 items-center justify-center rounded-md" :class="change.tint">
        <SupaIcon :name="change.icon" :ui="{ icon: 'size-[18px]' }" />
      </span>

      <span class="flex min-w-0 flex-1 flex-col tablet:flex-row tablet:items-center tablet:gap-3">
        <span class="flex shrink-0 items-baseline justify-between gap-2 text-xs font-medium tablet:w-36 tablet:text-sm" :class="change.tint.split(' ')[1]">
          <span data-testid="notification-type">{{ change.label }}</span>
          <span class="font-normal text-black/60 tablet:hidden">{{ change.ago }}</span>
        </span>
        <span class="min-w-0 flex-1" :class="change.isUnread && 'max-tablet:pr-9'">
          <span class="block text-[15px] leading-5 wrap-anywhere" :class="change.isUnread && 'font-medium'">
            <component :is="change.isGone ? 's' : 'span'">{{ change.title }}</component>
          </span>
          <span class="block text-sm leading-5 wrap-anywhere text-black/60">
            <template v-if="change.before"><s>{{ change.before }}</s>{{ ' ' }}</template>
            {{ [change.when, change.priority, change.repeats, change.dates, change.author].filter(Boolean).join(', ') }}
          </span>
          <span v-if="change.advice" class="block text-sm leading-5 wrap-anywhere whitespace-pre-line text-warning-deep" data-testid="notification-conflict">{{ change.advice }}</span>
          <span v-if="source && !change.isPair" class="flex items-center gap-1.5 text-sm leading-5 text-black/60">
            <span class="size-2 shrink-0 rounded-full" :style="{ backgroundColor: source.color }" />
            <span class="truncate">{{ source.label }}</span>
          </span>
          <span v-if="needed" class="mt-1 inline-block rounded-md bg-primary-deep px-2 py-0.5 text-xs font-medium text-white tablet:hidden">{{ needed }}</span>
        </span>
      </span>
    </button>

    <span v-if="needed" class="shrink-0 rounded-md bg-primary-deep px-2 py-1 text-xs font-medium text-white max-tablet:hidden" data-testid="notification-needed">{{ needed }}</span>
    <span class="w-20 shrink-0 text-right text-xs text-black/60 max-tablet:hidden">{{ change.ago }}</span>
    <span class="flex w-8 shrink-0 justify-center pointer-coarse:w-11 max-tablet:absolute max-tablet:right-0.5 max-tablet:bottom-1">
      <button
        v-if="change.isUnread"
        type="button"
        class="flex size-8 cursor-pointer items-center justify-center rounded-full hover:bg-primary-soft pointer-coarse:size-11"
        :aria-label="`Mark as read: ${change.title}`"
        title="Mark as read"
        @click="$emit('read')"
      >
        <span class="size-2 rounded-full bg-primary-deep" />
      </button>
    </span>
  </div>
</template>
