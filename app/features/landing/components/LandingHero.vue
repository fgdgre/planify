<script setup lang="ts">
import { trackClick, trackSection } from '@shared/lib/analytics'
import { ROUTES } from '@shared/constants/routes'
import { landingEffects } from '../effects'
import { useCalmMotion } from '../composables/useCalmMotion'
import LandingHeroStage from './LandingHeroStage.vue'

const words = ['Google', 'client', 'work', 'personal']
const isCalm = useCalmMotion()
const rotatingOn = computed(() => landingEffects.rotatingWord && !isCalm.value)

const activeWord = ref(0)
const leavingWord = ref(-1)
const wordBox = ref<HTMLElement | null>(null)
const wordWidth = ref('')
let leaveTimer: ReturnType<typeof setTimeout> | undefined

function fitWord() {
  const word = wordBox.value?.children[activeWord.value]
  if (word) wordWidth.value = word.getBoundingClientRect().width + 'px'
}

function nextWord() {
  leavingWord.value = activeWord.value
  clearTimeout(leaveTimer)
  leaveTimer = setTimeout(() => (leavingWord.value = -1), 650)
  activeWord.value = (activeWord.value + 1) % words.length
  nextTick(fitWord)
}

const { pause: stopWords, resume: startWords } = useIntervalFn(nextWord, 2200, { immediate: false })

watch(rotatingOn, (on) => (on ? startWords() : stopWords()))

onMounted(() => {
  if (rotatingOn.value) {
    document.fonts.ready.then(fitWord)
    startWords()
  }
})

onBeforeUnmount(() => {
  stopWords()
  clearTimeout(leaveTimer)
})
</script>

<template>
  <section
    v-bind="trackSection('hero')"
    class="relative isolate flex min-h-[calc(100dvh-4rem)] flex-col overflow-hidden px-5 pt-10 text-center tablet:px-10 tablet:pt-14"
    :style="landingEffects.aurora ? undefined : 'background: radial-gradient(ellipse 60% 50% at 50% 0%, #e3dcfb 0%, transparent 70%)'"
  >
    <div v-if="landingEffects.aurora" class="aurora pointer-events-none absolute -inset-x-[10%] -top-[20%] -z-10 h-[780px] opacity-65 blur-[60px]">
      <span /><span /><span />
    </div>

    <div class="flex flex-1 flex-col items-center justify-center">
      <span class="inline-flex items-center gap-2 rounded-full border border-border bg-white py-[5px] pr-3 pl-1.5 text-[13px] text-zinc-700">
        <span class="rounded-full bg-primary-deep px-2 py-0.5 text-[11px] font-semibold text-white">New</span>
        Connect your own AI assistant
      </span>

      <h1 class="mx-auto mt-5 max-w-[820px] text-4xl leading-[1.05] font-semibold tracking-[-0.035em] tablet:text-5xl desk:text-6xl">
        All your
        <span class="sr-only">Google</span>
        <span
          ref="wordBox"
          aria-hidden="true"
          class="relative inline-block h-[calc(1lh+.22em)] overflow-hidden align-top -mb-[.22em] transition-[width] duration-600 ease-[cubic-bezier(.2,.8,.2,1)]"
          :style="{ width: wordWidth || undefined }"
        >
          <b
            v-for="(word, index) in words"
            :key="word"
            :data-word="word"
            class="inline-block font-semibold whitespace-nowrap transition-[transform,opacity] duration-600 ease-[cubic-bezier(.2,.8,.2,1)] before:content-[attr(data-word)]"
            :class="[index > 0 && 'absolute top-0 left-0', index === activeWord ? 'opacity-100' : index === leavingWord ? '-translate-y-[150%] opacity-0' : 'translate-y-[150%] opacity-0']"
          />
        </span>
        calendars.<br>
        <em class="bg-linear-to-r from-primary-deep to-primary bg-clip-text text-transparent not-italic">One calm place.</em>
      </h1>

      <p class="mx-auto mt-4 max-w-[560px] text-[17px] leading-[1.55] text-placeholder">
        Planify brings your accounts, meeting notes and every change together, and reminds you in time.
      </p>

      <div class="mt-6 flex flex-wrap justify-center gap-2.5">
        <NuxtLink
          :to="ROUTES.SIGNUP"
          v-bind="trackClick('hero_signup')"
          class="rounded-[9px] bg-primary-deep px-[18px] py-[11px] text-sm font-semibold text-white shadow-[0_8px_24px_-10px_var(--primary-deep)]"
        >
          Connect Google Calendar
        </NuxtLink>
        <a
          href="#how-it-works"
          v-bind="trackClick('hero_how_it_works')"
          class="rounded-[9px] border border-border bg-white px-[18px] py-[11px] text-sm font-semibold"
        >
          See how it works
        </a>
      </div>
    </div>

    <LandingHeroStage class="mt-10 mb-12 shrink-0" />
  </section>
</template>

<style scoped>
.aurora span {
  position: absolute;
  border-radius: 50%;
  mix-blend-mode: multiply;
  animation: drift 18s ease-in-out infinite alternate;
}
.aurora span:nth-child(1) { width: 520px; height: 420px; left: 22%; top: 0; background: #cfc6f2; }
.aurora span:nth-child(2) { width: 420px; height: 380px; left: 48%; top: 60px; background: #e3dcfb; animation-duration: 22s; }
.aurora span:nth-child(3) { width: 360px; height: 300px; left: 36%; top: 180px; background: #d9eefc; animation-duration: 26s; }
@keyframes drift {
  to { transform: translate(60px, 40px) scale(1.12); }
}

@media (prefers-reduced-motion: reduce) {
  .aurora span { animation: none; }
}
</style>
