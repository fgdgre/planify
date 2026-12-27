<script setup lang="ts">
import { trackClick, trackSection } from '@shared/lib/analytics'
import { ROUTES } from '@shared/constants/routes'
import { MARKETING_PAGES } from '../pages'

const groups = (['Features', 'Use cases', 'Guides'] as const).map((name) => ({
  name,
  pages: MARKETING_PAGES.filter((page) => page.group === name),
}))

</script>

<template>
  <div v-bind="trackSection('footer')">
    <section class="bg-[#efebfb] px-5 py-16 text-center tablet:py-24">
      <h2 class="text-[29px] leading-[1.08] font-bold tracking-[-0.03em] tablet:text-[46px]">See your real day</h2>
      <NuxtLink
        :to="ROUTES.SIGNUP"
        v-bind="trackClick('footer_signup')"
        class="mt-6 inline-flex min-h-[50px] items-center rounded-[13px] bg-primary-deep px-6 font-semibold text-white transition-colors hover:bg-[#503f9f]"
      >
        Connect Google Calendar
      </NuxtLink>
      <p class="mt-3.5 text-[15px] text-[#5c5573]">Free, in the browser, nothing to install.</p>
    </section>

    <nav aria-label="Planify pages" class="pt-12 grid gap-8 px-5 pb-10 text-sm tablet:grid-cols-3 tablet:px-10">
      <div v-for="group in groups" :key="group.name">
        <h2 class="text-[13px] font-semibold text-foreground">{{ group.name }}</h2>
        <ul class="mt-3 space-y-2 text-placeholder">
          <li v-for="page in group.pages" :key="page.path">
            <NuxtLink :to="page.path" trailing-slash="append" v-bind="trackClick('footer_page')" class="hover:text-foreground">{{ page.title }}</NuxtLink>
          </li>
        </ul>
      </div>
    </nav>

    <footer class="flex flex-col items-center justify-between gap-3 border-t border-border px-5 pt-6 pb-8 text-[13px] text-placeholder tablet:flex-row tablet:px-10">
      <span class="flex items-center gap-2 text-[15px] font-semibold text-foreground">
        <SupaLogo class="size-[22px]" />
        Planify
      </span>
      <span class="flex gap-4">
        <NuxtLink :to="ROUTES.PRIVACY_POLICY" trailing-slash="append" v-bind="trackClick('footer_privacy')">Privacy Policy</NuxtLink>
        <NuxtLink :to="ROUTES.TERMS_OF_SERVICE" trailing-slash="append" v-bind="trackClick('footer_terms')">Terms of Service</NuxtLink>
        <span>© 2026</span>
      </span>
    </footer>
  </div>
</template>
