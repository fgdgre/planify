<script setup lang="ts">
import { trackClick, trackSection } from '@shared/lib/analytics'
import { MARKETING_PAGES } from '../pages'

const props = defineProps<{ current: string }>()

const related = computed(() => MARKETING_PAGES.filter((page) => page.path !== props.current))
</script>

<template>
  <section aria-labelledby="related-title" v-bind="trackSection('related')" class="mx-auto max-w-[1060px] px-5 pb-16 tablet:px-10">
    <h2 id="related-title" class="text-[22px] font-semibold tracking-[-0.03em]">Keep reading</h2>
    <div class="mt-5 grid gap-4 tablet:grid-cols-3">
      <NuxtLink
        v-for="page in related"
        :key="page.path"
        :to="page.path"
        trailing-slash="append"
        v-bind="trackClick('related_page')"
        class="rounded-[18px] border border-border bg-white p-5 transition-colors hover:border-primary"
      >
        <span class="text-[12px] font-semibold text-primary-deep">{{ page.group }}</span>
        <h3 class="mt-1.5 text-base font-semibold tracking-[-0.02em]">{{ page.title }}</h3>
        <p class="mt-1.5 text-sm leading-[1.5] text-placeholder">{{ page.summary }}</p>
      </NuxtLink>
    </div>
  </section>
</template>
