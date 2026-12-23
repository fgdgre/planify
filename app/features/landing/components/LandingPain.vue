<script setup lang="ts">
import { trackSection } from '@shared/lib/analytics'
import { useReveal } from '../composables/useReveal'

const checks = [
  { place: 'Client calendar', found: 'Free after 1:00 pm', color: '#e5484d', isProblem: false },
  { place: 'Second client, other account', found: 'Review at 2:00 pm', color: '#30a46c', isProblem: true },
  { place: 'Personal calendar', found: 'Dentist at 3:00 pm', color: '#3e7bfa', isProblem: false },
  { place: 'Notes from the last call', found: 'In a doc, or was it a chat?', color: '#9688CF', isProblem: true },
]

const header = ref<HTMLElement | null>(null)
const scene = ref<HTMLElement | null>(null)
const headerShown = useReveal(header)
const sceneShown = useReveal(scene)

const stepClass = computed(() => (sceneShown.value ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'))
</script>

<template>
  <section id="product" v-bind="trackSection('pain')" class="mx-auto grid max-w-[1260px] scroll-mt-20 items-center gap-12 border-t border-border px-5 py-16 tablet:px-10 tablet:py-[120px] desk:grid-cols-[1fr_1.1fr] desk:gap-20">
    <div ref="header" class="transition-[opacity,translate] duration-800 ease-[cubic-bezier(.2,.8,.2,1)]" :class="headerShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'">
      <span class="text-[13px] font-semibold text-primary-deep">Sounds familiar?</span>
      <h2 class="mt-2.5 mb-3.5 text-3xl leading-[1.08] font-semibold tracking-[-0.035em] tablet:text-5xl">One simple question. Four places to check.</h2>
      <p class="max-w-[520px] text-base leading-[1.6] text-placeholder">
        Every account knows only its own part of your day. So each “are you free?” starts a small investigation, and one missed tab is enough to book the same hour twice.
      </p>
      <p class="mt-5 max-w-[520px] text-base leading-[1.6] font-medium">
        Planify puts the calendars, the notes and the news about changes side by side, so you answer after one look.
      </p>
    </div>

    <div ref="scene" class="rounded-[28px] bg-primary-soft p-5 tablet:p-8">
      <div class="flex justify-start transition-[opacity,translate] duration-600" :class="stepClass">
        <p class="max-w-[80%] rounded-2xl rounded-bl-md bg-white px-4 py-3 text-sm font-medium shadow-[0_10px_30px_-18px_rgba(60,40,120,0.5)]">Can we talk on Thursday at 2?</p>
      </div>

      <ul class="my-5 space-y-2.5">
        <li
          v-for="(check, index) in checks"
          :key="check.place"
          class="flex items-center gap-3 rounded-xl border border-border bg-white px-4 py-3 text-sm transition-[opacity,translate] duration-600"
          :class="stepClass"
          :style="{ transitionDelay: sceneShown ? `${500 + index * 450}ms` : undefined }"
        >
          <span class="size-2.5 flex-none rounded-full" :style="{ background: check.color }" />
          <span class="min-w-0 flex-1 tablet:flex tablet:items-center tablet:justify-between tablet:gap-4">
            <b class="block font-semibold">{{ check.place }}</b>
            <span :class="check.isProblem ? 'font-medium text-[#b4232a]' : 'text-placeholder'">{{ check.found }}</span>
          </span>
        </li>
      </ul>

      <div class="flex justify-end transition-[opacity,translate] duration-600" :class="stepClass" :style="{ transitionDelay: sceneShown ? '2400ms' : undefined }">
        <p class="max-w-[80%] rounded-2xl rounded-br-md bg-primary-deep px-4 py-3 text-sm font-medium text-white">Sorry, 2 is taken. How about 4?</p>
      </div>
    </div>
  </section>
</template>
