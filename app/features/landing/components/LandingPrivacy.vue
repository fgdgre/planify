<script setup lang="ts">
import { ROUTES } from '@shared/constants/routes'
import { trackClick, trackSection } from '@shared/lib/analytics'

const facts = [
  { title: 'Nothing changes in Google', text: 'Planify shows your Google events. It never edits, moves or deletes them.' },
  { title: 'Only you see your data', text: 'Every account can reach its own events, notes and settings, and nothing else.' },
  { title: 'No ads, no tracking cookies', text: 'Your data is not sold, and your calendar is not shared with third parties.' },
  { title: 'Gone when you say so', text: 'Remove a Google account, and Planify deletes its events and access keys.' },
]
</script>

<template>
  <section id="privacy" v-bind="trackSection('security')" class="mx-auto max-w-[1260px] scroll-mt-16 px-5 py-14 tablet:px-10 tablet:py-24">
    <h2 class="text-[29px] leading-[1.08] font-bold tracking-[-0.03em] tablet:text-[46px]">What happens with your calendar</h2>
    <div class="mt-9 grid gap-x-9 gap-y-7 tablet:grid-cols-2 desk:grid-cols-4">
      <div v-for="fact in facts" :key="fact.title">
        <h3 class="text-lg font-semibold">{{ fact.title }}</h3>
        <p class="mt-1 leading-[1.55] text-[#5c5573]">{{ fact.text }}</p>
      </div>
    </div>
    <NuxtLink
      :to="ROUTES.PRIVACY_POLICY"
      trailing-slash="append"
      v-bind="trackClick('security_privacy')"
      class="mt-7 inline-block py-2 font-semibold text-primary-deep underline underline-offset-4"
    >
      Read the privacy policy
    </NuxtLink>
  </section>
</template>
