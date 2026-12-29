<script setup lang="ts">
import {
  CalendarCell,
  CalendarCellTrigger,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHead,
  CalendarGridRow,
  CalendarHeadCell,
  CalendarHeader,
  CalendarHeading,
  CalendarNext,
  CalendarPrev,
  CalendarRoot,
} from 'reka-ui'
import type { DateValue } from '@internationalized/date'
import { errorMessage as errorMessageVariants, label as labelVariants } from '~/shared/ui/input/input'
import { calendarDay, calendarHeading, calendarNavigation, calendarWeekDay, toCalendarDate, toDate, WEEK_STARTS_ON } from './calendar'

defineProps<{
  label?: string
  defaultValue?: Date
  min?: Date
  max?: Date
  errorMessage?: string
  plain?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: any): void
  (e: 'monthChange', value: { year: number; month: number }): void
}>()

const onPlaceholderChange = (value: DateValue) => {
  emit('monthChange', { year: value.year, month: value.month })
}

const date = defineModel({
  get(value: Date | undefined) {
    return toCalendarDate(value)
  },
  set(value: DateValue) {
    return toDate(value)
  },
  required: true,
})

const weekDays = ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su']
</script>

<template>
  <div class="w-full">
    <p v-if="label" :class="[labelVariants({ error: !!errorMessage })]">{{ label }}</p>

    <CalendarRoot
      :weekDays
      class="w-full p-4"
      v-slot="{ grid }"
      :class="[!plain && 'rounded-md border bg-modal shadow-sm', errorMessage ? 'border-error' : 'border-border']"
      fixed-weeks
      :min-value="toCalendarDate(min)"
      :max-value="toCalendarDate(max)"
      :defaultValue="toCalendarDate(defaultValue)"
      v-model="date"
      :week-starts-on="WEEK_STARTS_ON"
      @update:placeholder="onPlaceholderChange"
      :aria-invalid="Boolean(errorMessage)"
      :aria-describedby="errorMessage"
    >
      <CalendarHeader class="flex items-center justify-between">
        <CalendarPrev
          :class="calendarNavigation()"
        >
          <SupaIcon name="radix-icons:chevron-left" />
        </CalendarPrev>
        <CalendarHeading :class="calendarHeading()" />

        <CalendarNext
          :class="calendarNavigation()"
        >
          <SupaIcon name="radix-icons:chevron-right" />
        </CalendarNext>
      </CalendarHeader>
      <div class="flex flex-col space-y-4 pt-4 sm:flex-row sm:space-x-4 sm:space-y-0">
        <CalendarGrid
          v-for="month in grid"
          :key="month.value.toString()"
          class="w-full border-collapse select-none space-y-1"
        >
          <CalendarGridHead>
            <CalendarGridRow class="mb-1 grid w-full grid-cols-7">
              <CalendarHeadCell v-for="day in weekDays" :key="day" :class="calendarWeekDay()">
                {{ day }}
              </CalendarHeadCell>
            </CalendarGridRow>
          </CalendarGridHead>
          <CalendarGridBody class="grid gap-1">
            <CalendarGridRow
              v-for="(weekDates, index) in month.rows"
              :key="`weekDate-${index}`"
              class="grid grid-cols-7 gap-1"
            >
              <CalendarCell
                v-for="weekDate in weekDates"
                :key="weekDate.toString()"
                :date="weekDate"
                class="relative text-center mx-auto text-sm"
              >
                <CalendarCellTrigger
                  :day="weekDate"
                  :month="month.value"
                  :class="calendarDay()"
                />
              </CalendarCell>
            </CalendarGridRow>
          </CalendarGridBody>
        </CalendarGrid>
      </div>
    </CalendarRoot>
    <p v-if="errorMessage" :class="errorMessageVariants()">{{ errorMessage }}</p>
  </div>
</template>
