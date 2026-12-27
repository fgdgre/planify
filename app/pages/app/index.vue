<script setup lang="ts">
import { trackClick } from '@shared/lib/analytics'
import { useDashboard } from '@widgets/dashboard'
import { EventsLineChart } from '@entities/charts'
import { NotesItem } from '@features/notes'
import { RecentNotifications } from '@features/notification-center'
import { FeedbackCheckIn } from '@features/feedback'
import { ConnectGoogleBlock, useSyncOnReturn } from '@features/integrations/google-calendar'
import { useGoogleCalendarStore } from '@entities/google-account'
import { endOf, mapCalendarEventRowToDisplay, useEventLinks, type MeetingLink } from '@entities/calendar'
import { resolveAppPath, useTourTarget } from '@shared/api/demo'
import { ROUTES } from '@shared/constants/routes'

definePageMeta({
  title: 'Home',
  layout: 'app',
  middleware: ['google-calendar-events'],
})

const {
  accounts,
  todaysEventNotes,
  todaysEvents,
  notesByEventId,
  buckets,
  stats,
  formatStart,
  eventBarColor,
  openEventView,
  openNoteInEventSidebar,
  openCreateNote,
  goCalendar,
  handleDeleteNote,
  load,
} = useDashboard()

const { accountsLoaded } = storeToRefs(useGoogleCalendarStore())
const hasNoAccounts = computed(() => accountsLoaded.value && accounts.value.length === 0)

useSyncOnReturn()

const { meetingLinkOf } = useEventLinks()

const meetingLinks = computed(() => {
  const now = Date.now()
  const links = new Map<string, MeetingLink>()
  for (const event of todaysEvents.value) {
    if (endOf(event).getTime() < now) continue
    const link = meetingLinkOf(mapCalendarEventRowToDisplay(event))
    if (link) links.set(event.id, link)
  }
  return links
})

const statsRef = useTemplateRef('statsRef')
useTourTarget('statsRow', statsRef)

await load()
</script>

<template>
  <Teleport to="#page-header-actions" defer>
    <SupaButton
      color="primary"
      icon="lucide:calendar"
      :ui="{ button: 'rounded-[10px]', icon: 'order-last size-4 max-tablet:hidden' }"
      @click="goCalendar"
      v-bind="trackClick('dashboard_open_calendar')"
    >
      Open Calendar
    </SupaButton>
    <SupaButton
      color="primary"
      outline
      :ui="{ button: 'rounded-[10px]' }"
      @click="openCreateNote"
      v-bind="trackClick('dashboard_new_note')"
    >
      Add Note
    </SupaButton>
  </Teleport>

  <div class="@container flex-1 overflow-auto">
    <section class="flex flex-col gap-6 px-4 py-6 tablet:px-6">
      <ConnectGoogleBlock v-if="hasNoAccounts" />

      <div class="grid gap-x-6 gap-y-8 @3xl:grid-cols-2 @3xl:grid-rows-[auto_1fr]">
        <RecentNotifications class="min-w-0" />

        <div class="flex min-w-0 flex-col gap-4 @3xl:row-span-2" data-testid="dashboard-schedule">
          <div class="flex items-center justify-between gap-4">
            <h2 class="text-xl leading-7 tablet:text-2xl tablet:leading-8 font-medium text-black">Today's Schedule</h2>
            <NuxtLink class="text-sm text-primary underline underline-offset-2" :to="resolveAppPath(ROUTES.CALENDAR)" v-bind="trackClick('dashboard_open_calendar')">
              View all
            </NuxtLink>
          </div>

          <div class="flex flex-col w-full gap-3">
            <div
              v-if="todaysEvents.length === 0"
              class="p-8 border border-dashed border-black/10 rounded-[14px] text-center text-sm text-black/45"
            >
              Nothing scheduled for today.
            </div>

            <div
              v-for="event in todaysEvents"
              :key="event.id"
              class="flex items-center gap-4 p-4 bg-white border border-black/10 rounded-[14px] w-full text-left cursor-pointer transition-colors hover:border-primary/50"
              :class="event.response_status === 'declined' ? 'opacity-60' : ''"
              role="button"
              tabindex="0"
              @click="openEventView(event)"
              @keydown.enter.prevent="openEventView(event)"
              @keydown.space.prevent="openEventView(event)"
            >
              <span class="w-12 text-sm leading-5 font-medium text-black/40 shrink-0">
                {{ formatStart(event) }}
              </span>
              <span
                class="w-1 h-12 rounded-full shrink-0"
                :style="{ background: eventBarColor(event) }"
              />
              <div class="flex flex-col gap-1 min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <p class="text-base leading-6 font-medium text-black truncate">
                    {{ event.title || '(No title)' }}
                  </p>
                  <span
                    v-if="event.response_status === 'declined'"
                    class="shrink-0 rounded-full bg-black/5 px-2 py-0.5 text-xs text-black/60"
                    data-testid="dashboard-event-declined"
                  >
                    Declined
                  </span>
                </div>
                <p v-if="event.creator_email" class="truncate text-sm leading-5 text-black/50">
                  {{ event.creator_email }}
                </p>

                <div
                  v-if="notesByEventId.get(event.id)?.length"
                  class="flex flex-wrap gap-1.5 mt-1.5"
                  @click.stop
                >
                  <button
                    v-for="note in notesByEventId.get(event.id)"
                    :key="note.id"
                    type="button"
                    class="inline-flex items-center gap-1.5 max-w-[min(100%,220px)] px-2.5 py-1 bg-primary/10 text-foreground rounded-full text-xs leading-4 cursor-pointer transition-colors hover:bg-primary/20"
                    @click="openEventView(event, note)"
                  >
                    <SupaIcon name="lucide:notebook-pen" :ui="{ icon: 'size-3.5 shrink-0' }" />
                    <span class="truncate">{{ note.title }}</span>
                  </button>
                </div>
              </div>

              <a
                v-if="meetingLinks.get(event.id)"
                :href="meetingLinks.get(event.id)!.url"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex shrink-0 items-center gap-1.5 self-center rounded-[10px] bg-primary px-3 py-1.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
                data-testid="dashboard-join-meeting"
                @click.stop
                @keydown.stop
              >
                <SupaIcon name="lucide:video" :ui="{ icon: 'size-4' }" />
                Join
              </a>
            </div>
          </div>
        </div>

        <div class="flex min-w-0 flex-col gap-4" data-testid="dashboard-notes">
          <div class="flex items-center justify-between gap-4">
            <h2 class="text-xl leading-7 tablet:text-2xl tablet:leading-8 font-medium text-black">Notes for today's events</h2>
            <NuxtLink class="text-sm text-primary underline underline-offset-2" :to="resolveAppPath(ROUTES.NOTES)" v-bind="trackClick('dashboard_open_notes')">
              View all
            </NuxtLink>
          </div>

          <div
            v-if="todaysEventNotes.length === 0"
            class="p-8 border border-dashed border-black/10 rounded-[14px] text-center text-sm text-black/45"
          >
            No notes linked to today's events.
          </div>

          <div
            v-else
            class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-4"
          >
            <NotesItem
              v-for="note in todaysEventNotes"
              :key="note.id"
              :item="note"
              class="bg-white"
              @view="() => openNoteInEventSidebar(note)"
              @delete="() => handleDeleteNote(note)"
            />
          </div>
        </div>
      </div>
    </section>

    <section
      class="flex flex-col gap-6 px-4 py-10 tablet:px-6 bg-[linear-gradient(135deg,#fff_0%,rgba(150,136,207,0.05)_50%,#fff_100%)]"
    >
      <div class="flex max-w-[768px] flex-col gap-2">
        <h2 class="text-xl leading-7 tablet:text-2xl tablet:leading-8 font-medium text-black">
          Add your plans for today
          <span class="text-primary">and a couple of easy tips</span>
        </h2>
        <p class="text-base leading-6 text-black/60">
          Choose an account, day, time, write notes and colour according to your mood
        </p>
      </div>

      <div class="border border-black/10 bg-white rounded-2xl p-4 tablet:p-8 flex flex-col gap-4">
        <EventsLineChart :buckets="buckets" />

        <div class="flex justify-between gap-2">
          <div
            v-for="bucket in buckets"
            :key="bucket.dayIndex"
            class="flex-1 flex flex-col items-center"
          >
            <span class="text-xs leading-4 font-medium text-black/40 text-center">{{ bucket.shortLabel }}</span>
            <span class="text-sm leading-5 text-black/60 text-center">{{ bucket.date }}</span>
          </div>
        </div>

        <div class="border-t border-black/10 pt-6 text-sm leading-5 text-black/50 text-center">
          Event distribution for this week
        </div>
      </div>
    </section>

    <section class="px-4 py-6 tablet:px-6 tablet:py-8">
      <div ref="statsRef" class="flex flex-wrap gap-6">
        <div
          v-for="(stat, i) in stats"
          :key="stat.label"
          class="flex-1 min-w-[240px] border border-black/10 rounded-[14px] p-5 tablet:p-8 flex flex-col gap-4 bg-white"
        >
          <div
            class="size-12 rounded-[10px] flex items-center justify-center"
            :class="i % 2 === 0 ? 'bg-[rgba(150,136,207,0.08)]' : ''"
          >
            <SupaIcon :name="stat.icon" :ui="{ icon: 'size-6 text-foreground' }" />
          </div>
          <p class="text-4xl leading-10 font-medium text-black">{{ stat.value }}</p>
          <p class="text-sm leading-5 text-black/50">{{ stat.label }}</p>
        </div>
      </div>
    </section>

    <FeedbackCheckIn class="mx-4 mb-6 tablet:mx-6 tablet:mb-8" />
  </div>
</template>
