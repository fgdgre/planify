<script setup lang="ts">
import { trackClick } from '@shared/lib/analytics'
import { resolveAppPath, useTourTarget } from '@shared/api/demo'
import { ROUTES } from '@shared/constants/routes'
import { DayEvent, NextEvent, WeekStrip, freeLabel, timeOf, useDay } from '@widgets/dashboard'
import { useUnreadNotifications } from '@entities/notification'
import { RecentNotifications } from '@features/notification-center'
import { FeedbackCheckIn } from '@features/feedback'
import { ConnectGoogleBlock, useSyncOnReturn } from '@features/integrations/google-calendar'

definePageMeta({
  title: 'Home',
  layout: 'app',
  middleware: ['google-calendar-events'],
})

const {
  now,
  day,
  next,
  week,
  title,
  summary,
  nextTime,
  hasNoAccounts,
  hiddenAccounts,
  disconnected,
  needsYou,
  accountsOf,
  colorOf,
  priorityOf,
  notesOf,
  joinLinkOf,
  answerLinkOf,
  load,
  openEvent,
  openNote,
  addNoteTo,
  openDay,
  openCalendar,
  planFreeTime,
  createNote,
} = useDay()

useSyncOnReturn()

const { unreadCount } = useUnreadNotifications()

const today = computed(() => new Date(now.value.getFullYear(), now.value.getMonth(), now.value.getDate()))
const clock = computed(() => timeOf(now.value))
const freeBefore = (id: string) => day.value.free.find(({ before }) => before === id)
const isNext = (id: string) => next.value?.event.id === id

const scrollTo = (selector: string) => document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'center' })

const dayRef = useTemplateRef('dayRef')
useTourTarget('dayPlan', dayRef)
const dayEvents = useTemplateRef<InstanceType<typeof DayEvent>[]>('dayEvents')
useTourTarget('overlap', computed(() => dayEvents.value?.find(({ $props }) => $props.planned.overlaps) ?? null))

await load()
</script>

<template>
  <Teleport to="#page-header-actions" defer>
    <SupaButton
      outline
      :ui="{ button: 'rounded-[10px]' }"
      @click="createNote"
      v-bind="trackClick('dashboard_new_note')"
    >
      Add note
    </SupaButton>
    <SupaButton
      outline
      :ui="{ button: 'rounded-[10px] max-tablet:hidden' }"
      @click="openCalendar"
      v-bind="trackClick('dashboard_open_calendar')"
    >
      Open calendar
    </SupaButton>
  </Teleport>

  <div class="@container flex-1 overflow-auto">
    <div class="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-5 tablet:px-6 tablet:py-7">
      <header>
        <h2 class="text-2xl leading-8 font-semibold text-black" data-testid="home-date">{{ title }}</h2>
        <p class="text-[15px] leading-6 text-black/65">
          <span data-testid="home-summary">{{ summary }}</span>
          <template v-if="hiddenAccounts">. {{ hiddenAccounts }} {{ hiddenAccounts === 1 ? 'calendar is' : 'calendars are' }} hidden</template>
        </p>
        <p class="flex gap-4 text-sm font-medium @3xl:hidden">
          <button v-if="unreadCount" type="button" class="cursor-pointer py-2 text-primary-deep hover:underline" @click="scrollTo('#changes')">
            {{ unreadCount }} {{ unreadCount === 1 ? 'change' : 'changes' }}
          </button>
          <button v-if="needsYou" type="button" class="cursor-pointer py-2 text-warning-deep hover:underline" @click="scrollTo('[data-needs-you]')">
            {{ needsYou }} {{ needsYou === 1 ? 'needs' : 'need' }} you
          </button>
        </p>
      </header>

      <ConnectGoogleBlock v-if="hasNoAccounts" />

      <NextEvent
        v-if="next && nextTime"
        :planned="next"
        :label="nextTime"
        :accounts="accountsOf(next)"
        :color="colorOf(next)"
        :notes="notesOf(next)"
        :join-link="joinLinkOf(next)"
        @open="openEvent(next)"
        @open-note="(note) => openNote(next!, note)"
      />

      <div class="grid gap-x-10 gap-y-8 @3xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section ref="dayRef" data-testid="dashboard-schedule">
          <h2 class="flex min-h-8 items-center pb-2 text-sm font-medium text-black/60">Today</h2>

          <p v-if="!day.events.length && !day.wholeDay.length" class="border-t border-black/8 py-3 text-[15px] text-black/65">
            No events today. The day is yours.
          </p>

          <ul v-else>
            <DayEvent
              v-for="planned in day.wholeDay"
              :key="planned.event.id"
              :planned="planned"
              :today="today"
              :accounts="accountsOf(planned)"
              :color="colorOf(planned)"
              :priority="priorityOf(planned)"
              :notes="notesOf(planned)"
              :join-link="null"
              :answer-link="answerLinkOf(planned)"
              @open="openEvent(planned)"
              @open-note="(note) => openNote(planned, note)"
              @add-note="addNoteTo(planned)"
            />
            <template v-for="planned in day.events" :key="planned.event.id">
              <li v-if="day.nowBefore === planned.event.id && freeBefore(planned.event.id)?.isNow" class="flex items-center gap-2 text-xs leading-4 font-semibold text-red-700" data-testid="home-now">
                <span><span class="sr-only">Now </span>{{ clock }}</span>
                <span class="h-0.5 flex-1 rounded-full bg-red-600" />
              </li>
              <li v-if="freeBefore(planned.event.id)" class="flex items-center justify-between gap-3 border-t border-black/8 py-1.5 pl-[92px] text-sm" data-testid="home-free">
                <span class="min-w-0" :class="freeBefore(planned.event.id)!.isNow ? 'font-medium text-emerald-800' : 'text-black/60'">{{ freeLabel(freeBefore(planned.event.id)!) }}</span>
                <SupaButton
                  variant="transparent"
                  size="sm"
                  test-id="home-plan"
                  :aria-label="`Plan something, ${freeLabel(freeBefore(planned.event.id)!)}`"
                  :ui="{ button: 'shrink-0 px-2 text-primary-deep hover:underline pointer-coarse:min-h-11' }"
                  v-bind="trackClick('home_plan_free_time')"
                  @click="planFreeTime(freeBefore(planned.event.id)!)"
                >
                  Plan something
                </SupaButton>
              </li>
              <li v-if="day.nowBefore === planned.event.id && !freeBefore(planned.event.id)?.isNow" class="flex items-center gap-2 text-xs leading-4 font-semibold text-red-700" data-testid="home-now">
                <span><span class="sr-only">Now </span>{{ clock }}</span>
                <span class="h-0.5 flex-1 rounded-full bg-red-600" />
              </li>
              <DayEvent
                ref="dayEvents"
                :planned="planned"
                :today="today"
                :accounts="accountsOf(planned)"
                :color="colorOf(planned)"
                :priority="priorityOf(planned)"
                :notes="notesOf(planned)"
                :join-link="isNext(planned.event.id) || planned.isDeclined ? null : joinLinkOf(planned)"
                :answer-link="answerLinkOf(planned)"
                @open="openEvent(planned)"
                @open-note="(note) => openNote(planned, note)"
                @add-note="addNoteTo(planned)"
              />
            </template>
          </ul>
        </section>

        <div class="flex min-w-0 flex-col gap-8">
          <RecentNotifications>
            <NuxtLink
              v-for="account in disconnected"
              :key="account.id"
              :to="resolveAppPath(ROUTES.SETTINGS)"
              class="flex items-start gap-3 border-t border-black/8 py-2.5 hover:underline"
              data-needs-you
              data-testid="home-reconnect"
            >
              <SupaIcon name="lucide:unplug" :ui="{ icon: 'mt-0.5 size-[18px] shrink-0 text-warning-deep' }" />
              <span class="min-w-0 text-[15px] leading-5 font-medium wrap-anywhere text-black">
                Connect {{ account.email }} again
                <span class="block text-sm font-normal text-black/60">Planify gets no new events from it</span>
              </span>
            </NuxtLink>
          </RecentNotifications>

          <WeekStrip :days="week" :color-of="colorOf" @open="openDay" />
        </div>
      </div>

      <FeedbackCheckIn />
    </div>
  </div>
</template>
