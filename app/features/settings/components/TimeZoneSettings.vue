<script setup lang="ts">
import { useTimeZoneSetting } from '../composables/time-zone'

const { timeZone, isSaved, differsFromDevice, deviceZone, deviceLabel, options, loading, save } = useTimeZoneSetting()
</script>

<template>
  <div class="divide-y divide-border rounded-md border border-border">
    <div class="flex flex-col gap-3 p-4 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-4">
      <div class="min-w-0">
        <p class="text-sm font-medium">Time zone</p>
        <p class="text-xs text-muted-foreground" data-testid="time-zone-status">
          {{ isSaved ? 'Saved for your account.' : 'Following this device. Pick a time zone to save it for your account.' }}
        </p>
      </div>

      <SupaDropdown
        :model-value="timeZone"
        :items="options"
        :disabled="loading"
        menu-stretch
        test-id="time-zone-select"
        :ui="{ wrapper: 'w-full tablet:w-[280px] shrink-0', itemsList: 'max-h-[260px]' }"
        @update:model-value="(zone) => save(String(zone))"
      />
    </div>

    <div
      v-if="differsFromDevice"
      class="flex items-center justify-between gap-4 p-4"
      data-testid="time-zone-device-hint"
    >
      <p class="text-xs text-muted-foreground">This device is set to {{ deviceLabel }}.</p>

      <SupaButton
        variant="transparent"
        size="sm"
        :disabled="loading"
        test-id="time-zone-use-device"
        @click="save(deviceZone)"
      >
        Use it
      </SupaButton>
    </div>
  </div>
</template>
