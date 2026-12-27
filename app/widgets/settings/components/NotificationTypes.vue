<script setup lang="ts">
import { computed, ref } from 'vue'
import { NOTIFICATION_GROUPS, NOTIFICATION_TYPES } from '@entities/notification'
import type { NotificationGroup, NotificationPreferenceKey, NotificationSwitches } from '@entities/notification'

const props = defineProps<{
  switches: NotificationSwitches
  loading?: boolean
  telegram: { value: string; checked: boolean; disabled: boolean }[]
}>()

const emit = defineEmits<{
  app: [keys: NotificationPreferenceKey[], isOn: boolean]
  telegram: [keys: NotificationPreferenceKey[], isOn: boolean]
}>()

const opened = ref<NotificationGroup[]>(['events'])

const toggleGroup = (group: NotificationGroup) => {
  opened.value = opened.value.includes(group) ? opened.value.filter((one) => one !== group) : [...opened.value, group]
}

const groups = computed(() => NOTIFICATION_GROUPS.map((group) => {
  const types = NOTIFICATION_TYPES.filter((type) => type.group === group.value).map((type) => {
    const option = props.telegram.find(({ value }) => value === type.key)
    const isOn = props.switches[type.key]
    return { ...type, isOn, telegram: option && { checked: option.checked && isOn, disabled: option.disabled || !isOn } }
  })
  const offered = types.filter((type) => type.telegram && !type.telegram.disabled)
  const on = types.filter(({ isOn }) => isOn).length
  const sent = offered.filter((type) => type.telegram?.checked).length

  return {
    ...group,
    types,
    isOpen: opened.value.includes(group.value),
    summary: `${on} of ${types.length} on`,
    app: { keys: types.map(({ key }) => key), some: on > 0, all: on === types.length },
    telegram: { keys: offered.map(({ key }) => key), some: sent > 0, all: sent > 0 && sent === offered.length },
  }
}))
</script>

<template>
  <div class="overflow-hidden rounded-md border border-border [--channels:56px_72px] tablet:[--channels:96px_96px]">
    <div class="grid grid-cols-[minmax(0,1fr)_var(--channels)] items-center border-b border-border bg-placeholder/5 px-4 py-2.5 text-xs font-medium text-muted-foreground">
      <span>Type</span>
      <span class="text-center">In the app</span>
      <span class="text-center">Telegram</span>
    </div>

    <div v-for="group in groups" :key="group.value" class="border-b border-border last:border-b-0" :data-testid="`notification-group-${group.value}`">
      <div class="grid grid-cols-[minmax(0,1fr)_var(--channels)] items-center px-4">
        <button type="button" class="flex min-h-12 min-w-0 cursor-pointer items-center gap-2 text-left" :aria-expanded="group.isOpen" @click="toggleGroup(group.value)">
          <SupaIcon name="lucide:chevron-down" :ui="{ icon: `size-4 shrink-0 text-placeholder transition-transform ${group.isOpen ? '' : '-rotate-90'}` }" />
          <span class="text-sm font-medium">{{ group.label }}</span>
          <span class="truncate text-xs text-muted-foreground">{{ group.summary }}</span>
        </button>
        <SupaCheckbox
          :model-value="group.app.some"
          :indeterminate="group.app.some && !group.app.all"
          :disabled="loading"
          size="sm"
          :aria-label="`${group.label}: all in the app`"
          :ui="{ wrapper: 'justify-center' }"
          :test-id="`notification-all-${group.value}`"
          @update:model-value="emit('app', group.app.keys, !group.app.all)"
        />
        <SupaCheckbox
          :model-value="group.telegram.some"
          :indeterminate="group.telegram.some && !group.telegram.all"
          :disabled="!group.telegram.keys.length"
          size="sm"
          :aria-label="`${group.label}: all to Telegram`"
          :ui="{ wrapper: 'justify-center' }"
          :test-id="`telegram-all-${group.value}`"
          @update:model-value="emit('telegram', group.telegram.keys, !group.telegram.all)"
        />
      </div>

      <div v-if="group.isOpen" class="pb-2">
        <div v-for="type in group.types" :key="type.key" class="grid min-h-10 grid-cols-[minmax(0,1fr)_var(--channels)] items-center px-4 py-1 hover:bg-foreground/[0.03]">
          <p class="flex min-w-0 flex-wrap items-baseline gap-x-2 pl-6">
            <span class="text-sm">{{ type.label }}</span>
            <span class="text-xs text-muted-foreground">{{ type.hint }}</span>
          </p>
          <SupaCheckbox
            :model-value="type.isOn"
            :disabled="loading"
            size="sm"
            :aria-label="`${type.label}: in the app`"
            :ui="{ wrapper: 'justify-center' }"
            :test-id="`notification-${type.key}`"
            @update:model-value="(value) => emit('app', [type.key], value)"
          />
          <SupaCheckbox
            v-if="type.telegram"
            :model-value="type.telegram.checked"
            :disabled="type.telegram.disabled"
            size="sm"
            :aria-label="`${type.label}: to Telegram`"
            :ui="{ wrapper: 'justify-center' }"
            :test-id="`telegram-notification-${type.key}`"
            @update:model-value="(value) => emit('telegram', [type.key], value)"
          />
        </div>
      </div>
    </div>
  </div>
</template>
