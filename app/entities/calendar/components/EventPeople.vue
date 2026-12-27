<script setup lang="ts">
import type { EventAnswer, EventGuest } from '../types'

const props = defineProps<{
  organizer?: { email: string; name?: string }
  guests: EventGuest[]
  ownEmails: string[]
  answer?: EventAnswer
  answerUrl?: string | null
}>()

const emit = defineEmits<{ showPerson: [email: string] }>()

const SHOWN = 6
const ANSWERS: Record<string, string> = { accepted: 'Going', declined: 'Not going', tentative: 'Maybe', needsAction: 'No answer yet' }
const OWN_ANSWERS: Record<EventAnswer, string> = {
  accepted: 'You accepted',
  declined: 'You declined',
  tentative: 'You said maybe',
  needsAction: 'You have not answered',
}

const showsAll = ref(false)

const isOwn = (email: string) => props.ownEmails.includes(email.toLowerCase())

const people = computed(() => {
  const organizer = props.organizer
  const rest = props.guests.filter(({ email }) => !isOwn(email) && email !== organizer?.email.toLowerCase())
  const known = props.guests.find(({ email }) => email === organizer?.email.toLowerCase())

  return [
    ...(organizer ? [{ email: organizer.email, name: organizer.name ?? known?.name ?? null, role: 'Organizes' }] : []),
    ...rest.map(({ email, name, response }) => ({ email, name, role: response ? ANSWERS[response] ?? '' : '' })),
  ].map((person) => ({ ...person, isYou: isOwn(person.email) }))
})

const shown = computed(() => (showsAll.value ? people.value : people.value.slice(0, SHOWN)))
const hidden = computed(() => people.value.length - shown.value.length)

const initials = (label: string) => label.split(/[\s.@_-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('')
</script>

<template>
  <section v-if="people.length || answer" class="border-t border-border pt-4" data-testid="event-people">
    <h3 class="mb-2 text-sm font-medium text-black/60">People</h3>

    <div v-if="answer" class="mb-1.5 flex flex-wrap items-center justify-between gap-2" data-testid="event-own-answer">
      <span class="text-sm" :class="answer === 'needsAction' && 'font-medium text-warning-deep'">{{ OWN_ANSWERS[answer] }}</span>
      <a v-if="answerUrl && answer === 'needsAction'" :href="answerUrl" target="_blank" rel="noopener noreferrer" class="text-sm font-medium text-primary-deep hover:underline">
        Answer in Google
      </a>
    </div>

    <ul>
      <li v-for="person in shown" :key="person.email">
        <component
          :is="person.isYou ? 'div' : 'button'"
          :type="person.isYou ? undefined : 'button'"
          class="group -mx-2 flex w-[calc(100%+1rem)] items-center gap-2.5 rounded-md px-2 py-1.5 text-left pointer-coarse:min-h-11"
          :class="!person.isYou && 'cursor-pointer hover:bg-primary-soft'"
          :title="person.isYou ? undefined : `Show all events with ${person.name ?? person.email}`"
          data-testid="event-person"
          @click="!person.isYou && emit('showPerson', person.email)"
        >
          <span class="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-semibold text-primary-deep">{{ initials(person.name ?? person.email) }}</span>
          <span class="min-w-0 flex-1 truncate text-sm">{{ person.isYou ? 'You' : person.name ?? person.email }}</span>
          <span class="shrink-0 text-xs text-black/60">{{ person.role }}</span>
        </component>
      </li>
    </ul>

    <button v-if="hidden > 0" type="button" class="mt-1 cursor-pointer py-1 text-sm font-medium text-primary-deep hover:underline" @click="showsAll = true">
      Show {{ hidden }} more
    </button>
  </section>
</template>
