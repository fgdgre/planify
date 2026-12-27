<script setup lang="ts">
import { trackSection } from '@shared/lib/analytics'
import { TOUR_STEPS, type TourStep } from '@shared/api/demo/director-protocol'
import { demoSteps } from '../demo-steps'
import LandingDemoFrame from './LandingDemoFrame.vue'

const sentinels = useTemplateRef<HTMLElement[]>('sentinels')
const activeStep = ref<TourStep>(1)
const copy = computed(() => demoSteps.find(({ step }) => step === activeStep.value)!)
const lastCopy = demoSteps.at(-1)!

useIntersectionObserver(
  sentinels as Ref<HTMLElement[] | null>,
  (entries) => entries.forEach(({ target, isIntersecting }) => {
    const step = TOUR_STEPS[sentinels.value?.indexOf(target as HTMLElement) ?? -1]
    if (isIntersecting && step) activeStep.value = step
  }),
  { rootMargin: '-45% 0px -45% 0px' },
)

const skip = () => {
  const next = document.getElementById('free-time')
  next?.scrollIntoView({ behavior: 'instant' })
  next?.focus({ preventScroll: true })
}
</script>

<template>
  <section id="demo" v-bind="trackSection('demo')" class="scroll-mt-16 bg-[#efebfb]">
    <div class="relative desk:min-h-[500vh]">
      <div class="mx-auto grid max-w-[1560px] gap-7 px-5 pt-6 pb-12 tablet:px-10 desk:sticky desk:top-16 desk:h-[calc(100dvh-4rem)] desk:grid-cols-[minmax(230px,0.5fr)_minmax(0,1.9fr)] desk:gap-12 desk:py-5">
        <div class="desk:self-center" aria-live="polite">
          <div class="desk:hidden">
            <h2 class="text-3xl leading-[1.08] font-bold tracking-[-0.03em]">{{ lastCopy.title }}</h2>
            <p class="mt-3 text-[17px] leading-[1.55] text-[#5c5573]">{{ lastCopy.text }}</p>
          </div>
          <div :key="copy.step" class="copy max-desk:hidden" data-testid="demo-copy">
            <h2 class="text-[clamp(27px,2.7vw,40px)] leading-[1.08] font-bold tracking-[-0.03em] text-balance">{{ copy.title }}</h2>
            <p class="mt-3.5 text-lg leading-[1.55] text-[#5c5573]">{{ copy.text }}</p>
          </div>
        </div>
        <LandingDemoFrame :step="activeStep" @skip="skip" />
      </div>

      <div class="pointer-events-none absolute inset-0 flex flex-col max-desk:hidden" aria-hidden="true">
        <div
          v-for="step in TOUR_STEPS"
          :key="step"
          ref="sentinels"
          v-bind="trackSection(`demo_step_${step}`)"
          data-testid="demo-step-sentinel"
          class="flex-1"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
.copy {
  animation: rise 0.45s both;
}

@keyframes rise {
  from {
    opacity: 0;
    translate: 0 26px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .copy {
    animation: none;
  }
}
</style>
