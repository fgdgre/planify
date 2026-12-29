<script lang="ts" setup>
import { sanitizeHtml } from '@shared/lib/html/sanitize'
import { describeRecurrence } from '@shared/lib/recurrence'
import { clockOptions, countdown, timeOf, timesOf } from '@shared/lib/clock'
import { useTourTarget } from '@shared/api/demo'
import type { Note } from '@shared/types/note'
import { useGoogleCalendarStore } from '@entities/google-account'
import EventConflict from './EventConflict.vue'
import EventNoteTile from './EventNoteTile.vue'
import EventPeople from './EventPeople.vue'
import EventPriorityField from './EventPriorityField.vue'
import { useConflicts } from '../composables/conflicts'
import { useEventContext } from '../composables/event-context'
import { useEventLinks } from '../composables/event-links'
import { dayToDate, endOf, firstDayOf, lastDayOf, startOf } from '../helpers/event-days'
import { DEFAULT_PRIORITY, type EventPriority } from '@shared/lib/priority'
import type { CalendarEventDisplay } from '../types'

const props = withDefaults(
  defineProps<{
    selectedEvent?: CalendarEventDisplay | null
    eventNotes?: Note[]
    source?: { label: string; color: string }
    openNoteId?: string | null
    defaultPriority?: EventPriority
    priorityOf?: (event: CalendarEventDisplay) => EventPriority
    showAddNote?: boolean
  }>(),
  { eventNotes: () => [], priorityOf: ({ priority }: CalendarEventDisplay) => priority ?? DEFAULT_PRIORITY },
)

const emit = defineEmits<{
  noteClick: [note: Note]
  addNote: []
  showPerson: [email: string]
  showEvent: [id: string]
  setPriority: [priority: EventPriority | null, wholeSeries: boolean]
  preferred: [priority: EventPriority | undefined]
}>()

const notesRef = useTemplateRef('notesRef')
useTourTarget('eventNotes', notesRef)

const DESCRIPTION_TAGS = ['b', 'i', 'em', 'strong', 'a', 'br', 'p', 'ul', 'ol', 'li', 'u']
const DAY: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }
const DAY_MS = 86_400_000

const event = computed(() => props.selectedEvent)
const { guests, overlaps, moved } = useEventContext(event)
const { isKept, keepBoth, loadOnce, prefer } = useConflicts()
void loadOnce()
const { originalLinkOf } = useEventLinks()
const googleCalendarStore = useGoogleCalendarStore()

const decide = async (side: 'this' | 'other', other: CalendarEventDisplay) => {
  const shown = event.value
  if (!shown) return

  const [mine, theirs] = [props.priorityOf(shown), props.priorityOf(other)]
  const isDone = side === 'this' ? await prefer(shown, other, theirs) : await prefer(other, shown, mine)
  if (isDone) emit('preferred', side === 'this' ? 'high' : mine === 'high' ? 'normal' : shown.priority)
}

const ownEmails = computed(() => googleCalendarStore.accounts.map(({ email }) => email.toLowerCase()))
const originalUrl = computed(() => (event.value ? originalLinkOf(event.value) : null))
const locationUrl = computed(() => (/^https:\/\/\S+$/.test(event.value?.location ?? '') ? event.value!.location : null))

const organizer = computed(() => {
  if (event.value?.source !== 'google') return undefined
  const email = event.value.organizer_email ?? event.value.creator_email
  return email && !email.endsWith('.calendar.google.com') ? { email, name: event.value.organizer_name } : undefined
})

const dayOf = (date: Date) => date.toLocaleDateString('en-GB', { ...DAY, ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) })

const when = computed(() => {
  if (!event.value) return ''
  const [first, last] = [firstDayOf(event.value), lastDayOf(event.value)]
  const [start, end] = [startOf(event.value), endOf(event.value)]

  if (event.value.all_day) return first === last ? dayOf(dayToDate(first)) : `${dayOf(dayToDate(first))} – ${dayOf(dayToDate(last))}`
  return first === last ? `${dayOf(start)}, ${timesOf(start, end)}` : `${dayOf(start)}, ${timeOf(start)} – ${dayOf(end)}, ${timeOf(end)}`
})

const now = ref(new Date())
useIntervalFn(() => {
  now.value = new Date()
}, 60_000)
const soon = computed(() => {
  if (!event.value || event.value.all_day || event.value.cancelled) return ''
  const [start, end] = [startOf(event.value), endOf(event.value)]
  if (start <= now.value) return end > now.value ? 'now' : ''
  return start.getTime() - now.value.getTime() < DAY_MS ? `starts in ${countdown(start, now.value)}` : ''
})

const movedFrom = computed(() => {
  if (!moved.value) return ''
  const from = new Date(moved.value.from)
  const day = { weekday: 'short', day: 'numeric', month: 'short' } as const
  return moved.value.allDay ? from.toLocaleDateString('en-GB', { ...day, timeZone: 'UTC' }) : from.toLocaleString('en-GB', { ...day, ...clockOptions() })
})
</script>

<template>
  <p v-if="!event" class="text-sm text-black/60">Event details are not available.</p>

  <div v-else class="space-y-4 text-[15px]">
    <div>
      <h2 class="text-xl leading-tight font-semibold wrap-anywhere" :class="event.cancelled && 'line-through opacity-60'">{{ event.title }}</h2>
      <p class="mt-1.5" data-testid="event-when">{{ when }}</p>
      <p v-if="event.recurrence_rule" class="mt-0.5 text-sm text-black/60" data-testid="event-repeats">{{ describeRecurrence(event.recurrence_rule) }}</p>
      <p v-if="source || soon" class="mt-0.5 flex items-center gap-2 text-sm text-black/60">
        <span v-if="source" class="size-2.5 shrink-0 rounded-full" :style="{ backgroundColor: source.color }" />
        <span class="min-w-0 truncate">{{ [source?.label, soon].filter(Boolean).join(', ') }}</span>
      </p>
    </div>

    <p v-if="event.cancelled" class="rounded-lg bg-primary-soft px-3.5 py-2.5 text-sm" data-testid="event-cancelled">Cancelled in Google Calendar.</p>
    <p v-if="movedFrom" class="rounded-lg bg-primary-soft px-3.5 py-2.5 text-sm" data-testid="event-moved">Moved. Before: <s>{{ movedFrom }}</s></p>
    <EventConflict
      v-for="{ event: other, minutes } in overlaps"
      :key="other.id"
      :event="event"
      :other="other"
      :minutes="minutes"
      :priority="priorityOf(event)"
      :other-priority="priorityOf(other)"
      :is-kept="isKept(event, other)"
      @open="emit('showEvent', other.id)"
      @prefer="(side) => decide(side, other)"
      @keep="(keep) => keepBoth(event!, other, keep)"
    />

    <EventPriorityField
      v-if="!event.cancelled"
      :key="`priority-${event.id}`"
      :chosen="event.priority"
      :fallback="defaultPriority ?? DEFAULT_PRIORITY"
      :effective="event.priority ?? defaultPriority ?? DEFAULT_PRIORITY"
      :repeats="event.repeats"
      @change="(priority, wholeSeries) => emit('setPriority', priority, wholeSeries)"
    />

    <EventPeople
      :key="event.id"
      :organizer="organizer"
      :guests="guests"
      :own-emails="ownEmails"
      :answer="event.source === 'google' && !event.cancelled ? event.answer : undefined"
      :answer-url="originalUrl"
      @show-person="(email) => emit('showPerson', email)"
    />

    <section v-if="event.location" class="border-t border-border pt-4">
      <h3 class="mb-1 text-sm font-medium text-black/60">Place</h3>
      <a v-if="locationUrl" :href="locationUrl" target="_blank" rel="noopener noreferrer" class="wrap-anywhere text-primary-deep hover:underline">{{ locationUrl }}</a>
      <p v-else class="wrap-anywhere">{{ event.location }}</p>
    </section>

    <section v-if="eventNotes.length || showAddNote" class="border-t border-border pt-4">
      <h3 class="mb-2 text-sm font-medium text-black/60">Your notes</h3>
      <div v-if="eventNotes.length" ref="notesRef" class="space-y-2">
        <EventNoteTile v-for="note in eventNotes" :key="note.id" :note="note" :is-open="note.id === openNoteId" @open="emit('noteClick', note)" />
      </div>
      <button v-if="showAddNote" type="button" class="mt-1 cursor-pointer py-1.5 text-sm font-medium text-primary-deep hover:underline pointer-coarse:min-h-11" data-testid="event-add-note-link" @click="emit('addNote')">
        {{ eventNotes.length ? '+ Add another note' : '+ Add note' }}
      </button>
    </section>

    <section v-if="event.description" class="border-t border-border pt-4">
      <h3 class="mb-1 text-sm font-medium text-black/60">Description</h3>
      <div class="prose prose-sm max-w-none wrap-anywhere" v-html="sanitizeHtml(event.description, DESCRIPTION_TAGS)" />
    </section>
  </div>
</template>
