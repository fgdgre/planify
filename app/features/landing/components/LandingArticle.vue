<script setup lang="ts">
import { trackClick, trackSection } from '@shared/lib/analytics'
defineProps<{
  eyebrow: string
  title: string
  lead: string
  breadcrumbs: { name: string; path: string }[]
  updated?: string
}>()
</script>

<template>
  <article v-bind="trackSection('article')" class="mx-auto max-w-[760px] px-5 pt-10 pb-16 tablet:px-10 tablet:pt-16">
    <nav aria-label="Breadcrumb" class="mb-8 text-[13px] text-placeholder">
      <ol class="flex flex-wrap items-center gap-1.5">
        <li v-for="(crumb, index) in breadcrumbs" :key="crumb.path" class="flex items-center gap-1.5">
          <NuxtLink v-if="index < breadcrumbs.length - 1" :to="crumb.path" trailing-slash="append" v-bind="trackClick('breadcrumb')" class="hover:text-foreground">{{ crumb.name }}</NuxtLink>
          <span v-else aria-current="page" class="text-foreground">{{ crumb.name }}</span>
          <span v-if="index < breadcrumbs.length - 1" aria-hidden="true">/</span>
        </li>
      </ol>
    </nav>

    <header>
      <span class="text-[13px] font-semibold text-primary-deep">{{ eyebrow }}</span>
      <h1 class="mt-2.5 text-[34px] leading-[1.08] font-semibold tracking-[-0.035em] tablet:text-5xl">{{ title }}</h1>
      <p class="mt-5 text-[18px] leading-[1.55] text-placeholder">{{ lead }}</p>
      <p v-if="updated" class="mt-4 text-[13px] text-placeholder">
        Updated <time :datetime="updated">{{ new Date(updated + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) }}</time>
      </p>
    </header>

    <div class="landing-prose mt-10">
      <slot />
    </div>
  </article>
</template>

<style scoped>
.landing-prose :deep(h2) {
  margin-top: 2.75rem;
  margin-bottom: 0.875rem;
  font-size: 1.625rem;
  line-height: 1.2;
  font-weight: 600;
  letter-spacing: -0.03em;
}

.landing-prose :deep(h3) {
  margin-top: 1.75rem;
  margin-bottom: 0.5rem;
  font-size: 1.125rem;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.landing-prose :deep(p),
.landing-prose :deep(li) {
  font-size: 16.5px;
  line-height: 1.7;
  color: var(--foreground);
}

.landing-prose :deep(p) {
  margin-top: 0.875rem;
}

.landing-prose :deep(ul),
.landing-prose :deep(ol) {
  margin-top: 0.875rem;
  padding-left: 1.35rem;
}

.landing-prose :deep(ul) {
  list-style: disc;
}

.landing-prose :deep(ol) {
  list-style: decimal;
}

.landing-prose :deep(li + li) {
  margin-top: 0.4rem;
}

.landing-prose :deep(a) {
  color: var(--primary-deep);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.landing-prose :deep(strong) {
  font-weight: 600;
}

.landing-prose :deep(table) {
  margin-top: 1.25rem;
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.landing-prose :deep(th),
.landing-prose :deep(td) {
  border-bottom: 1px solid var(--border);
  padding: 0.6rem 0.5rem;
  text-align: left;
  vertical-align: top;
}

.landing-prose :deep(th) {
  font-weight: 600;
}

.landing-prose :deep(.answer) {
  margin-top: 0;
  border-left: 3px solid var(--primary);
  border-radius: 4px;
  background: #f6f4fc;
  padding: 1rem 1.25rem;
}
</style>
