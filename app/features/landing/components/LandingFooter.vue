<script setup lang="ts">
import { trackClick, trackSection } from '@shared/lib/analytics'
import { ROUTES } from '@shared/constants/routes'
import { useReveal } from '../composables/useReveal'
import { MARKETING_PAGES } from '../pages'

const groups = (['Features', 'Use cases', 'Guides'] as const).map((name) => ({
  name,
  pages: MARKETING_PAGES.filter((page) => page.group === name),
}))

const cta = ref<HTMLElement | null>(null)
const ctaShown = useReveal(cta)
</script>

<template>
  <div v-bind="trackSection('footer')">
    <section
      ref="cta"
      class="mx-5 mb-10 rounded-[28px] bg-primary-deep px-5 py-16 text-center text-white tablet:mx-10 tablet:px-10 tablet:py-20 transition-[opacity,translate] duration-800 ease-[cubic-bezier(.2,.8,.2,1)]"
      :class="ctaShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'"
    >
      <h2 class="text-3xl font-semibold tracking-[-0.035em] tablet:text-5xl">Stop juggling calendars.</h2>
      <p class="mt-3.5 mb-7 text-[17px] text-[#ece9f7]">Bring every account into one calm place.</p>
      <NuxtLink
        :to="ROUTES.SIGNUP"
        v-bind="trackClick('footer_signup')"
        class="inline-block rounded-[9px] bg-white px-[18px] py-[11px] text-sm font-semibold text-primary-deep"
      >
        Connect Google Calendar
      </NuxtLink>
    </section>

    <nav aria-label="Planify pages" class="grid gap-8 px-5 pb-10 text-sm tablet:grid-cols-3 tablet:px-10">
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
