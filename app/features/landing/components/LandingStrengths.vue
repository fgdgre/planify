<script setup lang="ts">
import { ref } from 'vue'
import { ROUTES } from '@shared/constants/routes'
import { trackClick, trackSection } from '@shared/lib/analytics'
import { useReveal } from '../composables/useReveal'

const reminders = [
  { when: '1 hour before', title: 'Acme demo', text: '2:00 pm · Google Meet · 1 note', color: '#e5484d' },
  { when: 'Just now', title: 'Yoga class is cancelled', text: 'Personal · Thursday, 6:00 pm', color: '#3e7bfa' },
]

const hours = [
  { name: 'Acme', value: '14 h', width: '100%', color: '#e5484d' },
  { name: 'Studio', value: '9 h', width: '64%', color: '#30a46c' },
  { name: 'Personal', value: '5 h', width: '36%', color: '#3e7bfa' },
]

const strengths = [
  { title: 'Notes stay with the meeting', text: 'Write notes inside any event. They are saved in Planify, not in the Google event, so guests never see them.' },
  { title: 'Personalized to you', text: 'Give each account its own name and color, choose which calendars to show and what you hear about.' },
  { title: 'No sharing setup', text: 'Each Google account connects through its own Google sign-in. Nobody has to share a calendar or change a setting for you.' },
  { title: 'Free, in the browser', text: 'Planify is free and there is no paid plan. It runs in the browser on a laptop or a phone, with nothing to install.' },
]

const header = ref<HTMLElement | null>(null)
const highlights = ref<HTMLElement | null>(null)
const grid = ref<HTMLElement | null>(null)
const headerShown = useReveal(header)
const highlightsShown = useReveal(highlights)
const gridShown = useReveal(grid)
</script>

<template>
  <section id="why-planify" v-bind="trackSection('why_planify')" class="mx-auto max-w-[1260px] scroll-mt-20 border-t border-border px-5 py-16 tablet:px-10 tablet:py-[120px]">
    <div ref="header" class="mx-auto max-w-[680px] text-center transition-[opacity,translate] duration-800 ease-[cubic-bezier(.2,.8,.2,1)]" :class="headerShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'">
      <span class="text-[13px] font-semibold text-primary-deep">Why Planify</span>
      <h2 class="mt-2.5 mb-3.5 text-3xl leading-[1.08] font-semibold tracking-[-0.035em] tablet:text-5xl">What Planify does well</h2>
      <p class="text-base leading-[1.55] text-placeholder">It keeps your accounts and notes in one place, tells you what changed, and lets your AI assistant work with all of it.</p>
    </div>

    <div ref="highlights" class="mt-12 grid gap-[18px] transition-[opacity,translate] duration-800 ease-[cubic-bezier(.2,.8,.2,1)] tablet:grid-cols-2" :class="highlightsShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'">
      <div id="notifications" class="flex scroll-mt-20 flex-col justify-between gap-8 rounded-[22px] bg-primary-soft p-6 tablet:p-8">
        <div>
          <h3 class="text-2xl font-semibold tracking-[-0.035em]">Notifications to stay on track</h3>
          <p class="mt-2 text-[15px] leading-[1.55] text-placeholder">
            Get a reminder up to three times before an event, and hear about new events, invitations and cancellations from every account. You choose the times, the kinds of news, what a message shows and the channel* it comes to.
          </p>
        </div>

        <div>
          <div class="space-y-2.5" aria-hidden="true">
            <div v-for="reminder in reminders" :key="reminder.title" class="flex gap-3 rounded-xl bg-white p-3.5 text-sm shadow-[0_10px_30px_-18px_rgba(60,40,120,0.5)]">
              <span class="w-1 flex-none rounded-full" :style="{ background: reminder.color }" />
              <div class="min-w-0 flex-1">
                <div class="flex justify-between gap-3"><b class="font-semibold">{{ reminder.title }}</b><span class="shrink-0 text-xs text-placeholder">{{ reminder.when }}</span></div>
                <p class="mt-0.5 text-[13px] text-placeholder">{{ reminder.text }}</p>
              </div>
            </div>
          </div>
          <p class="mt-4 text-[13px] text-placeholder">* Telegram for now. We plan to add more channels.</p>
        </div>
      </div>

      <div id="ai-assistant" class="flex scroll-mt-20 flex-col justify-between gap-8 rounded-[22px] bg-primary-soft p-6 tablet:p-8">
        <div>
          <h3 class="text-2xl font-semibold tracking-[-0.035em]">Your own AI assistant knows your calendar</h3>
          <p class="mt-2 text-[15px] leading-[1.55] text-placeholder">
            Connect Claude or another assistant that supports MCP, and ask about every account and note at once: where your hours go, what you agreed on last time, what to prepare for tomorrow.
          </p>
        </div>

        <div>
          <div class="rounded-xl bg-white p-4 text-sm shadow-[0_10px_30px_-18px_rgba(60,40,120,0.5)]" aria-hidden="true">
            <p class="ml-auto w-fit rounded-2xl rounded-br-md bg-primary-deep px-3.5 py-2 text-[13px] font-medium text-white">Who took most of my time this month?</p>
            <div class="mt-4 space-y-2.5">
              <div v-for="hour in hours" :key="hour.name" class="grid grid-cols-[64px_1fr_36px] items-center gap-3 text-[13px]">
                <span>{{ hour.name }}</span>
                <span class="h-2 rounded-full" :style="{ width: hour.width, background: hour.color }" />
                <span class="text-right font-semibold">{{ hour.value }}</span>
              </div>
            </div>
          </div>
          <p class="mt-4 text-[13px] text-placeholder">It only reads until you let it add and edit things too. Disconnect it in Settings at any time.</p>
        </div>
      </div>
    </div>

    <div ref="grid" class="mt-[18px] grid gap-[18px] transition-[opacity,translate] duration-800 ease-[cubic-bezier(.2,.8,.2,1)] tablet:grid-cols-2 desk:grid-cols-4" :class="gridShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'">
      <div v-for="strength in strengths" :key="strength.title" class="rounded-[18px] border border-border bg-white p-6">
        <h3 class="mb-1.5 text-lg font-semibold tracking-[-0.035em]">{{ strength.title }}</h3>
        <p class="text-sm leading-[1.55] text-placeholder">{{ strength.text }}</p>
      </div>
    </div>

    <div class="mt-10 text-center">
      <NuxtLink
        :to="ROUTES.SIGNUP"
        v-bind="trackClick('why_signup')"
        class="inline-block rounded-[9px] bg-primary-deep px-[18px] py-[11px] text-sm font-semibold text-white shadow-[0_8px_24px_-10px_var(--primary-deep)]"
      >
        Connect Google Calendar
      </NuxtLink>
    </div>
  </section>
</template>
