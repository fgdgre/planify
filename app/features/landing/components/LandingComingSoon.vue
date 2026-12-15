<script setup lang="ts">
import { ROUTES } from '@shared/constants/routes'
import { trackClick, trackSection } from '@shared/lib/analytics'

const plans = [
  { title: 'AI assistant', text: 'Ask for a summary of your week, or turn rough meeting notes into a clear list of what to do next.' },
  { title: 'Telegram reminders', text: 'A message in Telegram before a meeting starts and when something on your calendar changes.' },
  { title: 'More notifications', text: 'More kinds of changes in the feed, and a way to get them outside Planify.' },
]
</script>

<template>
  <section id="coming-soon" v-bind="trackSection('coming_soon')" class="mx-auto max-w-[1260px] scroll-mt-20 border-t border-border px-5 py-16 tablet:px-10 tablet:py-[120px]">
    <div class="mx-auto max-w-[680px] text-center">
      <span class="text-[13px] font-semibold text-primary-deep">Coming soon</span>
      <h2 class="mt-2.5 mb-3.5 text-3xl leading-[1.08] font-semibold tracking-[-0.035em] tablet:text-5xl">What we are building next</h2>
      <p class="text-base leading-[1.55] text-placeholder">These are not in Planify yet. Everything above this section works today.</p>
    </div>

    <div class="mt-12 grid gap-[18px] tablet:grid-cols-3">
      <div v-for="plan in plans" :key="plan.title" class="rounded-[18px] border border-dashed border-zinc-300 bg-zinc-50 p-6">
        <span class="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-primary-deep">Coming soon</span>
        <h3 class="mt-4 mb-1.5 text-lg font-semibold tracking-[-0.035em]">{{ plan.title }}</h3>
        <p class="text-sm leading-[1.55] text-placeholder">{{ plan.text }}</p>
      </div>
    </div>

    <div class="mt-10 text-center">
      <NuxtLink :to="ROUTES.SIGNUP" v-bind="trackClick('coming_soon_signup')" class="text-sm font-semibold text-primary-deep hover:underline">
        Start with what works today
      </NuxtLink>
    </div>
  </section>
</template>
