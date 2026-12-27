<script setup lang="ts">
import { useUserStore } from '@entities/user'
import { currentClock, timeOf } from '@shared/lib/clock'
import type { ClockFormat } from '@shared/lib/clock'
import { useSettings } from '../composables/settings'
import { defaultPreferences } from '../constants/preferences'
import { useSettingsStore } from '../stores/settings'

const OPTIONS: { value: ClockFormat; label: string }[] = [
  { value: '24h', label: '24 hours' },
  { value: '12h', label: 'AM and PM' },
]

const { preferences } = storeToRefs(useSettingsStore())
const userStore = useUserStore()
const { setUserPreferences } = useSettings()

const clock = computed(() => currentClock())
const example = computed(() => timeOf(new Date(2026, 0, 1, 14, 30)))

const save = (value: ClockFormat) => {
  if (!userStore.user || value === preferences.value?.clock) return
  return setUserPreferences(userStore.user.id, { ...(preferences.value ?? defaultPreferences), clock: value })
}
</script>

<template>
  <div class="flex flex-col gap-3 rounded-md border border-border p-4 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-4">
    <div>
      <p class="text-sm font-medium">Half past two is <span data-testid="clock-example">{{ example }}</span></p>
      <p class="text-xs text-muted-foreground">{{ preferences?.clock ? 'Saved for your account.' : 'Following this device.' }}</p>
    </div>
    <SupaSegmented :model-value="clock" :options="OPTIONS" test-id-prefix="clock" @update:model-value="save" />
  </div>
</template>
