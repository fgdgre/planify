<script setup lang="ts">
import { trackClick, trackSection } from '@shared/lib/analytics'
import { ROUTES } from '@shared/constants/routes'

const { y } = useWindowScroll()
</script>

<template>
  <nav
    v-bind="trackSection('nav')"
    class="sticky top-0 z-40 flex h-16 items-center justify-between border-b bg-white/70 px-5 text-sm backdrop-blur-md tablet:px-10"
    :class="y > 10 ? 'border-border' : 'border-transparent'"
  >
    <NuxtLink :to="ROUTES.LANDING" v-bind="trackClick('nav_logo')" class="flex items-center gap-2 text-[15px] font-semibold">
      <SupaLogo class="size-[22px]" />
      Planify
    </NuxtLink>

    <div class="hidden gap-7 text-placeholder tablet:flex">
      <NuxtLink to="/#product" v-bind="trackClick('nav_anchor')">Product</NuxtLink>
      <NuxtLink to="/#compare" v-bind="trackClick('nav_anchor')">Compare</NuxtLink>
      <NuxtLink to="/#how-it-works" v-bind="trackClick('nav_anchor')">How it works</NuxtLink>
      <NuxtLink to="/#demo" v-bind="trackClick('nav_anchor')">Demo</NuxtLink>
    </div>

    <div class="flex gap-2.5">
      <NuxtLink
        :to="ROUTES.LOGIN"
        v-bind="trackClick('nav_login')"
        class="rounded-[9px] border border-border bg-white px-4 py-2.5 font-semibold"
      >
        Log in
      </NuxtLink>
      <NuxtLink
        :to="ROUTES.SIGNUP"
        v-bind="trackClick('nav_signup')"
        class="rounded-[9px] bg-primary-deep px-4 py-2.5 font-semibold text-white shadow-[0_8px_24px_-10px_var(--primary-deep)]"
      >
        Start free
      </NuxtLink>
    </div>
  </nav>
</template>
