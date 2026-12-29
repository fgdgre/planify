<script setup lang="ts">
import {
  DateRangePickerCalendar,
  DateRangePickerCell,
  DateRangePickerCellTrigger,
  DateRangePickerContent,
  DateRangePickerGrid,
  DateRangePickerGridBody,
  DateRangePickerGridHead,
  DateRangePickerGridRow,
  DateRangePickerHeadCell,
  DateRangePickerHeader,
  DateRangePickerHeading,
  DateRangePickerNext,
  DateRangePickerPrev,
  DateRangePickerRoot,
  DateRangePickerTrigger,
  type DateRange,
} from 'reka-ui'
import { daysLabel } from '@shared/lib/clock/day'
import * as inputVariants from '../input/input'
import * as calendarVariants from '../calendar/calendar'
import * as datePickerVariants from './date-picker'

const props = withDefaults(
  defineProps<{
    label?: string
    placeholder?: string
    errorMessage?: string
    highlightError?: boolean
    numberOfMonths?: number
    disabled?: boolean
    readonly?: boolean
    minValue?: Date
    maxValue?: Date
    menuAlign?: 'start' | 'center' | 'end'
    size?: 'sm' | 'md' | 'lg' | 'xl'
    testId?: string
    ui?: { wrapper?: string; trigger?: string; label?: string; modal?: string }
  }>(),
  { menuAlign: 'start', placeholder: 'Choose a date' }
)

type Days = { start: Date | undefined; end: Date | undefined }

const days = defineModel<Days>({ required: true })

const isOpen = ref(false)
const firstDay = shallowRef<DateRange>()

const close = () => {
  isOpen.value = false
  firstDay.value = undefined
}

const range = computed<DateRange>({
  get: () => firstDay.value ?? { start: calendarVariants.toCalendarDate(days.value.start), end: calendarVariants.toCalendarDate(days.value.end) },
  set: (picked) => {
    firstDay.value = picked.end ? undefined : picked
    const start = calendarVariants.toDate(picked.start)
    if (start) days.value = { start, end: calendarVariants.toDate(picked.end) ?? start }
  },
})

const text = computed(() => (days.value.start && days.value.end ? daysLabel(days.value.start, days.value.end) : ''))
const hasError = computed(() => props.highlightError || Boolean(props.errorMessage))

const id = self.crypto.randomUUID()
</script>

<template>
  <div :class="datePickerVariants.datePickerWrapperUi({ class: ui?.wrapper })">
    <label v-if="label" :for="id" :class="inputVariants.label({ error: hasError, class: ui?.label })">{{ label }}</label>

    <DateRangePickerRoot
      v-model="range"
      v-model:open="isOpen"
      :number-of-months="numberOfMonths"
      :disabled
      :readonly
      :min-value="calendarVariants.toCalendarDate(minValue)"
      :max-value="calendarVariants.toCalendarDate(maxValue)"
      :week-starts-on="calendarVariants.WEEK_STARTS_ON"
      weekday-format="short"
      locale="en-GB"
      fixed-weeks
      prevent-deselect
      close-on-select
      @update:open="firstDay = undefined"
    >
      <DateRangePickerTrigger
        :id
        :class="datePickerVariants.datePickerTriggerUi({ size, error: hasError, empty: !text, disabled, readonly, class: ui?.trigger })"
        :data-testid="testId"
      >
        <span class="truncate">{{ text || placeholder }}</span>
        <SupaIcon name="radix-icons:calendar" size="xs" :ui="{ icon: 'shrink-0 text-placeholder' }" />
      </DateRangePickerTrigger>

      <DateRangePickerContent :side-offset="5" :collision-padding="8" :align="menuAlign" :class="datePickerVariants.datePickerMenuUi({ class: ui?.modal })">
        <DateRangePickerCalendar v-slot="{ weekDays, grid }" class="p-4">
          <DateRangePickerHeader class="flex items-center justify-between">
            <DateRangePickerPrev :class="calendarVariants.calendarNavigation()">
              <SupaIcon name="radix-icons:chevron-left" />
            </DateRangePickerPrev>
            <DateRangePickerHeading :class="calendarVariants.calendarHeading()" />
            <DateRangePickerNext :class="calendarVariants.calendarNavigation()">
              <SupaIcon name="radix-icons:chevron-right" />
            </DateRangePickerNext>
          </DateRangePickerHeader>

          <div class="flex flex-col gap-4 pt-4 sm:flex-row">
            <DateRangePickerGrid v-for="month in grid" :key="month.value.toString()" class="w-full border-collapse select-none">
              <DateRangePickerGridHead>
                <DateRangePickerGridRow class="mb-1 grid w-full grid-cols-7 gap-1">
                  <DateRangePickerHeadCell v-for="day in weekDays" :key="day" :class="calendarVariants.calendarWeekDay()">{{ day.slice(0, 2).toLowerCase() }}</DateRangePickerHeadCell>
                </DateRangePickerGridRow>
              </DateRangePickerGridHead>
              <DateRangePickerGridBody class="grid gap-1">
                <DateRangePickerGridRow v-for="(week, index) in month.rows" :key="index" class="grid grid-cols-7 gap-1">
                  <DateRangePickerCell v-for="day in week" :key="day.toString()" :date="day" class="relative mx-auto text-center text-sm">
                    <DateRangePickerCellTrigger :day :month="month.value" :class="calendarVariants.calendarDay({ range: true })" />
                  </DateRangePickerCell>
                </DateRangePickerGridRow>
              </DateRangePickerGridBody>
            </DateRangePickerGrid>
          </div>

          <div v-if="firstDay" class="flex items-center justify-between gap-3 pt-3">
            <p class="text-xs text-black/60">Several days? Click the last one</p>
            <SupaButton size="sm" test-id="date-picker-done" @click="close">Done</SupaButton>
          </div>
        </DateRangePickerCalendar>
      </DateRangePickerContent>
    </DateRangePickerRoot>

    <p v-if="errorMessage" :class="inputVariants.errorMessage()" role="alert">{{ errorMessage }}</p>
  </div>
</template>
