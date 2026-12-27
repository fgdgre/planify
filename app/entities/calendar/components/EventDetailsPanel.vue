<script lang="ts" setup>
import { computed, useTemplateRef } from 'vue'
import { sanitizeHtml } from '@shared/lib/html/sanitize'
import type { CalendarEventDisplay } from '@entities/calendar'
import type { Note } from '@shared/types/note'
import { useTourTarget } from '@shared/api/demo'
import EventNoteTile from './EventNoteTile.vue'
import { useEventLinks } from '../composables/event-links'
import { dayToDate, endOf, firstDayOf, lastDayOf, startOf } from '../helpers/event-days'

const props = withDefaults(
  defineProps<{
    selectedEvent?: CalendarEventDisplay | null
    eventNotes?: Note[]
    showActions?: boolean
    showTitle?: boolean
    clickableNotes?: boolean
    expandNotesInline?: boolean
    showAddNote?: boolean
    deleting?: boolean
    dismissing?: boolean
  }>(),
  {
    eventNotes: () => [],
  }
)

const notesRef = useTemplateRef('notesRef')
useTourTarget('eventNotes', notesRef)

const emit = defineEmits<{
  edit: []
  delete: []
  noteClick: [note: Note]
  addNote: []
  dismiss: []
}>()

const isInternal = computed(() => props.selectedEvent?.source === 'internal')

const DESCRIPTION_TAGS = ['b', 'i', 'em', 'strong', 'a', 'br', 'p', 'ul', 'ol', 'li', 'u']

const sanitize = (html: string) => sanitizeHtml(html, DESCRIPTION_TAGS)

const { meetingLinkOf, originalLinkOf } = useEventLinks()

const originalEventLink = computed(() => (props.selectedEvent ? originalLinkOf(props.selectedEvent) : null))

const DAY_FORMAT: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }
const TIME_FORMAT: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' }

const formatDay = (day: string) => dayToDate(day).toLocaleDateString('en-US', DAY_FORMAT)

const formatMoment = (date: Date) => date.toLocaleString('en-US', { ...DAY_FORMAT, ...TIME_FORMAT })

const meetingLink = computed(() => {
  const event = props.selectedEvent
  if (!event || event.cancelled) return null
  if (endOf(event).getTime() < Date.now()) return null
  return meetingLinkOf(event)
})

const formattedTime = computed(() => {
  const event = props.selectedEvent
  if (!event) return ''

  const firstDay = firstDayOf(event)
  const lastDay = lastDayOf(event)

  if (event.all_day) {
    return firstDay === lastDay ? formatDay(firstDay) : `${formatDay(firstDay)} - ${formatDay(lastDay)}`
  }

  const start = formatMoment(startOf(event))
  const end = endOf(event)

  return firstDay === lastDay
    ? `${start} - ${end.toLocaleString('en-US', TIME_FORMAT)}`
    : `${start} - ${formatMoment(end)}`
})
</script>

<template>
  <div class="space-y-3 text-sm">
    <div v-if="!selectedEvent" class="text-placeholder">
      Event details are not available.
    </div>

    <template v-else>
      <p v-if="showTitle" class="text-base font-medium text-foreground">
        {{ selectedEvent.title }}
      </p>

      <div
        v-if="selectedEvent.cancelled"
        class="flex items-center justify-between gap-3 rounded-md border border-border bg-gray-50 px-3 py-2"
        data-testid="event-cancelled"
      >
        <div class="flex items-center gap-2 text-gray-600">
          <Icon name="lucide:calendar-x" class="size-4 shrink-0" />
          <span>Cancelled in Google Calendar</span>
        </div>
        <SupaButton
          v-if="showActions"
          variant="transparent"
          size="sm"
          :loading="dismissing"
          @click="emit('dismiss')"
        >
          Remove from calendar
        </SupaButton>
      </div>

      <div
        v-if="selectedEvent.declined && !selectedEvent.cancelled"
        class="flex items-center gap-2 rounded-md border border-border bg-gray-50 px-3 py-2 text-gray-600"
        data-testid="event-declined"
      >
        <Icon name="lucide:calendar-minus" class="size-4 shrink-0" />
        <span>You declined this in Google Calendar</span>
      </div>

      <a
        v-if="meetingLink"
        :href="meetingLink.url"
        target="_blank"
        rel="noopener noreferrer"
        class="flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 pointer-coarse:min-h-11"
        data-testid="event-join-meeting"
      >
        <Icon name="lucide:video" class="size-4 shrink-0" />
        Join {{ meetingLink.label }}
      </a>

      <div v-if="formattedTime" class="flex items-start gap-2 text-gray-600">
        <Icon name="lucide:clock" class="mt-0.5 size-4 shrink-0" />
        <span>{{ formattedTime }}</span>
      </div>

      <div v-if="selectedEvent.location" class="flex items-start gap-2 text-gray-600">
        <Icon name="lucide:map-pin" class="mt-0.5 size-4 shrink-0" />
        <span>{{ selectedEvent.location }}</span>
      </div>

      <div v-if="selectedEvent.creator_email" class="flex items-start gap-2 text-gray-600">
        <Icon name="lucide:user" class="mt-0.5 size-4 shrink-0" />
        <span>{{ selectedEvent.creator_email }}</span>
      </div>

      <div v-if="originalEventLink" class="flex items-start gap-2 text-blue-600">
        <a :href="originalEventLink" target="_blank" rel="noopener noreferrer">Link to original event</a>
      </div>

      <div v-if="selectedEvent.description" class="border-t pt-3 mt-3">
        <div class="prose prose-sm max-w-none text-gray-700" v-html="sanitize(selectedEvent.description)" />
      </div>

      <div v-if="eventNotes.length" ref="notesRef" class="border-t pt-3 mt-3 space-y-2">
        <div class="flex items-center gap-1.5 text-gray-500">
          <Icon name="lucide:notebook-pen" class="size-4 shrink-0" />
          <span class="font-medium">Notes</span>
        </div>

        <EventNoteTile
          v-for="note in eventNotes"
          :key="note.id"
          :note="note"
          :clickable="clickableNotes"
          :expand-inline="expandNotesInline"
          @open="emit('noteClick', note)"
        />
      </div>

      <SupaTabButton
        v-if="showAddNote"
        label="Add note"
        :tab-filled="false"
        :active-tab="false"
        class="w-full flex-none"
        @click="emit('addNote')"
      >
        <div class="flex items-center justify-between gap-2">
          <p>Add note</p>
          <SupaIcon name="heroicons:plus" size="xs" />
        </div>
      </SupaTabButton>

      <slot name="after-add-note" />

      <div v-if="showActions && isInternal" class="flex gap-2 w-full border-t pt-3 mt-3">
        <SupaButton color="primary" @click="emit('edit')">
          Edit
        </SupaButton>
        <SupaButton color="error" :loading="deleting" @click="emit('delete')">
          Delete
        </SupaButton>
      </div>
    </template>
  </div>
</template>
