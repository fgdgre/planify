<script setup lang="ts">
import { ref } from 'vue'
import { ROUTES } from '@shared/constants/routes'
import { trackClick, trackSection } from '@shared/lib/analytics'
import { useReveal } from '../composables/useReveal'

const strengths = [
  { title: 'No sharing setup', text: 'Each Google account connects through its own Google sign-in. Nobody has to share a calendar or change a setting for you.' },
  { title: 'Personalized to you', text: 'Pick a color for each account, choose which calendars to show, and turn each kind of notification on or off.' },
  { title: 'Notes stay with the meeting', text: 'Write notes inside any event. They are saved in Planify, not in the Google event, so guests never see them.' },
  { title: 'One feed of changes', text: 'New events, invitations and cancellations from every account are listed on one Notifications page. Get them in Telegram too, if you want.' },
  { title: 'On time for every meeting', text: 'Connect Telegram to get a message before an event starts. Events with a Google Meet, Zoom or Teams link get a Join button.' },
  { title: 'Free, in the browser', text: 'Planify is free and there is no paid plan. It runs in the browser on a laptop or a phone, with nothing to install.' },
]

const header = ref<HTMLElement | null>(null)
const grid = ref<HTMLElement | null>(null)
const headerShown = useReveal(header)
const gridShown = useReveal(grid)
</script>

<template>
  <section id="why-planify" v-bind="trackSection('why_planify')" class="mx-auto max-w-[1260px] scroll-mt-20 border-t border-border px-5 py-16 tablet:px-10 tablet:py-[120px]">
    <div ref="header" class="mx-auto max-w-[680px] text-center transition-[opacity,translate] duration-800 ease-[cubic-bezier(.2,.8,.2,1)]" :class="headerShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'">
      <span class="text-[13px] font-semibold text-primary-deep">Why Planify</span>
      <h2 class="mt-2.5 mb-3.5 text-3xl leading-[1.08] font-semibold tracking-[-0.035em] tablet:text-5xl">What Planify does well</h2>
      <p class="text-base leading-[1.55] text-placeholder">A small calendar with one job: keep several Google accounts, and what you agreed in each meeting, in one place.</p>
    </div>

    <div ref="grid" class="mt-12 grid gap-[18px] transition-[opacity,translate] duration-800 ease-[cubic-bezier(.2,.8,.2,1)] tablet:grid-cols-3" :class="gridShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'">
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
