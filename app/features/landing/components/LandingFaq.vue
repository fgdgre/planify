<script setup lang="ts">
import { trackClick, trackSection } from '@shared/lib/analytics'
defineProps<{
  faqs: { question: string; answer: string }[]
  title?: string
  isWide?: boolean
}>()
</script>

<template>
  <section aria-labelledby="faq-title" v-bind="trackSection('faq')" class="mt-14" :class="isWide && 'mx-auto grid max-w-[1260px] gap-x-20 px-5 tablet:px-10 desk:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]'">
    <h2 id="faq-title" class="tracking-[-0.03em]" :class="isWide ? 'text-[29px] leading-[1.08] font-bold tablet:text-[46px]' : 'text-[26px] font-semibold'">{{ title ?? 'Questions people ask' }}</h2>
    <div class="mt-5 divide-y divide-border border-y border-border">
      <details v-for="faq in faqs" :key="faq.question" class="group py-4">
        <summary v-bind="trackClick('faq_question')" class="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold">
          {{ faq.question }}
          <span aria-hidden="true" class="text-placeholder transition-transform group-open:rotate-45">+</span>
        </summary>
        <p class="mt-2.5 text-[15.5px] leading-[1.65] text-placeholder">{{ faq.answer }}</p>
      </details>
    </div>
  </section>
</template>
