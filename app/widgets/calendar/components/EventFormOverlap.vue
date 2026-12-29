<script setup lang="ts">
import { watchDebounced } from '@vueuse/core'
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { useConflicts, useOverlaps, type CalendarEventDisplay, type EventOverlap } from '@entities/calendar'
import type { EventSidebarFormData } from '../composables/event-sidebar'
import { applyTime } from '../helpers/event-time'

const props = defineProps<{
  form: Pick<EventSidebarFormData, 'date' | 'all_day' | 'startTime' | 'endTime' | 'repeat'>
  event?: CalendarEventDisplay | null
}>()

const { loadOverlaps } = useOverlaps()
const { isKept } = useConflicts()

const overlaps = shallowRef<EventOverlap[]>([])
const isReady = ref(false)

const period = computed(() => {
  const { date: { start, end }, all_day: allDay, startTime, endTime } = props.form
  if (!start || !end || allDay || !startTime || !endTime) return ''
  return `${applyTime(start, startTime).toISOString()} ${applyTime(end, endTime).toISOString()}`
})

const names = computed(() => {
  const all = overlaps.value.map(({ event, minutes }) => `${event.title} by ${minutes} min`)
  return all.length > 2 ? `${all.slice(0, 2).join(', ')} and ${all.length - 2} more` : all.join(' and ')
})

const check = async () => {
  const wanted = period.value
  const [start, end] = wanted.split(' ')
  const found = start && end
    ? await loadOverlaps({ meeting_key: props.event?.meeting_key ?? '', start_at: start, end_at: end, all_day: false })
    : []
  if (wanted !== period.value) return

  overlaps.value = found.filter(({ event }) => !props.event || !isKept(props.event, event))
  isReady.value = true
}

watch(period, () => {
  isReady.value = false
})
watchDebounced(period, check, { debounce: 200 })
onMounted(check)

defineExpose({ isReady })
</script>

<template>
  <div role="status">
    <p v-if="names" class="flex items-start gap-1.5 pb-2 pl-[30px] text-sm wrap-anywhere text-warning-deep" data-testid="event-form-overlap">
      <SupaIcon name="lucide:triangle-alert" :ui="{ icon: 'mt-0.5 size-4 shrink-0' }" />
      <span>Overlaps {{ names }}{{ form.repeat ? ' on the first date' : '' }}</span>
    </p>
  </div>
</template>
