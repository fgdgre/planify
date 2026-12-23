<script setup lang="ts">
import { ref } from 'vue'
import { ROUTES } from '@shared/constants/routes'
import { trackClick, trackSection } from '@shared/lib/analytics'
import { useReveal } from '../composables/useReveal'

const points = [
  { title: 'Only you see your data', text: 'Every table in the database has access rules that limit a signed-in account to its own events, notes and settings.' },
  { title: 'Your password stays with Google', text: 'You sign in on Google\'s own page, so Planify never sees your Google password. You can take the access back any time, here or in your Google account.' },
  { title: 'No ads, no tracking cookies', text: 'Planify shows no ads and sets no tracking cookies. We do not sell your data or share your Google Calendar data with third parties.' },
  { title: 'Disconnect any time', text: 'Remove a Google account in Settings and Planify deletes its events and the access keys it stored. Your notes stay in your account.' },
]

const header = ref<HTMLElement | null>(null)
const grid = ref<HTMLElement | null>(null)
const headerShown = useReveal(header)
const gridShown = useReveal(grid)
</script>

<template>
  <section id="security" v-bind="trackSection('security')" class="mx-auto max-w-[1260px] scroll-mt-20 border-t border-border px-5 py-16 tablet:px-10 tablet:py-[120px]">
    <div ref="header" class="mx-auto max-w-[680px] text-center transition-[opacity,translate] duration-800 ease-[cubic-bezier(.2,.8,.2,1)]" :class="headerShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'">
      <span class="text-[13px] font-semibold text-primary-deep">Privacy and security</span>
      <h2 class="mt-2.5 mb-3.5 text-3xl leading-[1.08] font-semibold tracking-[-0.035em] tablet:text-5xl">Your calendar stays yours</h2>
      <p class="text-base leading-[1.55] text-placeholder">Planify asks for access to your Google Calendar, so here is how that access is handled.</p>
    </div>

    <div ref="grid" class="mt-12 grid gap-[18px] transition-[opacity,translate] duration-800 ease-[cubic-bezier(.2,.8,.2,1)] tablet:grid-cols-2" :class="gridShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'">
      <div v-for="point in points" :key="point.title" class="rounded-[18px] border border-border bg-white p-6">
        <h3 class="mb-1.5 text-lg font-semibold tracking-[-0.035em]">{{ point.title }}</h3>
        <p class="text-sm leading-[1.55] text-placeholder">{{ point.text }}</p>
      </div>
    </div>

    <div class="mt-10 text-center">
      <NuxtLink
        :to="ROUTES.PRIVACY_POLICY"
        trailing-slash="append"
        v-bind="trackClick('security_privacy')"
        class="text-sm font-semibold text-primary-deep underline underline-offset-4"
      >
        Read the privacy policy
      </NuxtLink>
    </div>
  </section>
</template>
