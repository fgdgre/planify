<script setup lang="ts">
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { dayLabel } from '@shared/lib/clock/day'
import * as inputVariants from '../input/input'
import * as datePickerVariants from '../date-picker-range/date-picker'

const props = withDefaults(
  defineProps<{
    label?: string
    placeholder?: string
    errorMessage?: string
    disabled?: boolean
    min?: Date
    max?: Date
    menuAlign?: 'start' | 'center' | 'end'
    size?: 'sm' | 'md' | 'lg' | 'xl'
    testId?: string
    ui?: { wrapper?: string; trigger?: string; label?: string; modal?: string }
  }>(),
  { menuAlign: 'start', placeholder: 'Choose a date' }
)

const date = defineModel<Date | undefined>({ required: true })

const isOpen = ref(false)
const id = self.crypto.randomUUID()

const choose = (day: Date | undefined) => {
  if (day) date.value = day
  isOpen.value = false
}
</script>

<template>
  <div :class="datePickerVariants.datePickerWrapperUi({ class: ui?.wrapper })">
    <label v-if="label" :for="id" :class="inputVariants.label({ error: Boolean(errorMessage), class: ui?.label })">{{ label }}</label>

    <PopoverRoot v-model:open="isOpen">
      <PopoverTrigger
        :id
        :disabled
        :class="datePickerVariants.datePickerTriggerUi({ size, error: Boolean(errorMessage), empty: !date, disabled, class: ui?.trigger })"
        :data-testid="testId"
      >
        <span class="truncate">{{ date ? dayLabel(date) : placeholder }}</span>
        <SupaIcon name="radix-icons:calendar" size="xs" :ui="{ icon: 'shrink-0 text-placeholder' }" />
      </PopoverTrigger>
      <PopoverPortal>
        <PopoverContent :align="menuAlign" :side-offset="5" :collision-padding="8" :class="datePickerVariants.datePickerMenuUi({ class: ui?.modal })">
          <SupaCalendar plain :model-value="date" :min :max @update:model-value="choose" />
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>

    <p v-if="errorMessage" :class="inputVariants.errorMessage()">{{ errorMessage }}</p>
  </div>
</template>
