<script setup lang="ts">
import { mainActionOf } from '../helpers/event-action'
import { useEventLinks } from '../composables/event-links'
import type { CalendarEventDisplay } from '../types'

const props = defineProps<{
  event: CalendarEventDisplay
  isOnCalendar?: boolean
  hasNotes?: boolean
  deleting?: boolean
  dismissing?: boolean
}>()

const emit = defineEmits<{
  edit: []
  delete: []
  deleteLater: []
  saveTemplate: []
  duplicate: []
  dismiss: []
  addNote: []
  showInCalendar: []
}>()

const { joinLinkOf, originalLinkOf } = useEventLinks()

const isOwn = computed(() => props.event.source === 'internal')
const isSeries = computed(() => isOwn.value && Boolean(props.event.repeats))
const meeting = computed(() => joinLinkOf(props.event))
const original = computed(() => originalLinkOf(props.event))
const main = computed(() => mainActionOf(props.event, meeting.value, Boolean(props.hasNotes)))

const more = computed(() => [
  ...(isOwn.value ? [{ value: 'duplicate', label: 'Duplicate', icon: 'lucide:copy' }] : []),
  ...(props.isOnCalendar ? [] : [{ value: 'showInCalendar', label: 'Show in calendar', icon: 'lucide:calendar-search' }]),
  ...(props.event.cancelled ? [] : [{ value: 'saveTemplate', label: 'Save as template', icon: 'lucide:layout-template' }]),
  ...(isOwn.value ? [{ value: 'delete', label: isSeries.value ? 'Delete this date' : 'Delete', icon: 'lucide:trash-2' }] : []),
  ...(isSeries.value ? [{ value: 'deleteLater', label: 'Delete this and later dates', icon: 'lucide:trash-2' }] : []),
])

const run = (action: unknown) => {
  if (action === 'duplicate') emit('duplicate')
  if (action === 'showInCalendar') emit('showInCalendar')
  if (action === 'delete') emit('delete')
  if (action === 'deleteLater') emit('deleteLater')
  if (action === 'saveTemplate') emit('saveTemplate')
}
</script>

<template>
  <div v-if="main || original || more.length" class="flex w-full flex-wrap items-center gap-2" data-testid="event-actions">
    <SupaButton v-if="main === 'dismiss'" color="primary" :loading="dismissing" test-id="event-dismiss" @click="emit('dismiss')">
      Remove from calendar
    </SupaButton>
    <a
      v-else-if="main === 'join' && meeting"
      :href="meeting.url"
      target="_blank"
      rel="noopener noreferrer"
      class="inline-flex min-h-9 items-center justify-center gap-2 rounded-md bg-primary-deep px-4 text-sm font-medium text-white transition-opacity hover:opacity-90 pointer-coarse:min-h-11"
      data-testid="event-join-meeting"
    >
      <SupaIcon name="lucide:video" size="xs" />
      Join {{ meeting.label }}
    </a>
    <SupaButton v-else-if="main === 'note'" color="primary" test-id="event-add-note" @click="emit('addNote')">Add note</SupaButton>

    <SupaButton v-if="isOwn && !event.cancelled" :color="main === 'edit' ? 'primary' : undefined" :outline="main !== 'edit'" test-id="event-edit" @click="emit('edit')">
      Edit event
    </SupaButton>

    <a
      v-if="original"
      :href="original"
      target="_blank"
      rel="noopener noreferrer"
      class="inline-flex min-h-9 items-center rounded-md border border-border px-4 text-sm font-medium hover:border-primary pointer-coarse:min-h-11"
      data-testid="event-open-original"
    >
      Open in Google
    </a>

    <SupaDropdown
      v-if="more.length"
      :items="more"
      :ui="{ trigger: 'h-9 w-9 min-w-9 justify-center p-0 pointer-coarse:size-11 pointer-coarse:min-w-11', menuContent: 'z-1000' }"
      test-id="event-more"
      @update:model-value="run"
    >
      <template #menuTrigger>
        <span class="sr-only">More</span>
        <SupaIcon size="sm" name="lucide:ellipsis" />
      </template>
    </SupaDropdown>
  </div>
</template>
