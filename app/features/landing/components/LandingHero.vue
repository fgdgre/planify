<script setup lang="ts">
import { trackClick, trackSection } from '@shared/lib/analytics'
import { ROUTES } from '@shared/constants/routes'
import LandingHeroDay from './LandingHeroDay.vue'
</script>

<template>
  <section v-bind="trackSection('hero')" class="bg-[#efebfb]">
    <div class="mx-auto grid max-w-[1260px] items-center gap-9 px-5 py-10 tablet:px-10 tablet:py-16 desk:min-h-[calc(100svh-4rem)] desk:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] desk:gap-20">
      <div>
        <h1 class="text-[38px] leading-[1.05] font-bold tracking-[-0.03em] text-balance tablet:text-[52px] desk:text-[66px]">
          Your whole day, from every Google account
        </h1>
        <p class="mt-5 max-w-[540px] text-[17px] leading-[1.55] text-pretty text-[#5c5573] tablet:text-xl">
          Planify puts up to three Google accounts on one calendar, keeps your private notes inside the meetings, and tells you what changed.
        </p>
        <div class="mt-6 flex flex-wrap gap-3">
          <NuxtLink
            :to="ROUTES.SIGNUP"
            v-bind="trackClick('hero_signup')"
            class="inline-flex min-h-[50px] items-center justify-center rounded-[13px] bg-primary-deep px-6 font-semibold text-white transition-colors hover:bg-[#503f9f] max-xs:w-full"
          >
            Connect Google Calendar
          </NuxtLink>
          <a
            href="#demo"
            v-bind="trackClick('hero_how_it_works')"
            class="inline-flex min-h-[50px] items-center justify-center rounded-[13px] border border-border bg-white px-6 font-semibold transition-colors hover:border-primary-deep max-xs:w-full"
          >
            See it in action
          </a>
        </div>
        <p class="mt-3.5 text-[15px] text-[#5c5573]">Free. Planify never changes anything in Google.</p>
      </div>
      <LandingHeroDay />
    </div>
  </section>
</template>
