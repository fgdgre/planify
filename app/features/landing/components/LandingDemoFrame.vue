<script setup lang="ts">
import { track, trackClick } from '@shared/lib/analytics'
import { TOUR_STEPS, type DemoAccount, type TourStep } from '@shared/api/demo/director-protocol'
import { SAMPLE_ACCOUNTS } from '../accounts'
import { useDemoFrame } from '../composables/useDemoFrame'

const props = defineProps<{ step: TourStep }>()

const emit = defineEmits<{ skip: [] }>()

const TOUR_URL = '/demo/calendar'
const PHONE_URL = '/demo/'
/** On desktop the app renders at this size and is scaled down to the frame, so its layout never gets squeezed. Below that it renders at the real size of the frame and shows its own phone layout. */
const APP_WIDTH = 1280
const APP_HEIGHT = 800

const section = ref<HTMLElement | null>(null)
const frame = ref<HTMLIFrameElement | null>(null)
const isMounted = useMounted()
const matchesDesk = useMediaQuery('(min-width: 1150px)')
const isDesk = computed(() => isMounted.value && matchesDesk.value)

/** The room the section leaves for the demo; on desktop the app is scaled to fit all of it, width and height. */
const area = ref<HTMLElement | null>(null)
const { width: areaWidth, height: areaHeight } = useElementSize(area)
const scale = computed(() => Math.min(areaWidth.value / APP_WIDTH, areaHeight.value / APP_HEIGHT))
const boxStyle = computed(() => (isDesk.value ? { width: `${APP_WIDTH * scale.value}px`, height: `${APP_HEIGHT * scale.value}px` } : undefined))
// `saveData` is not in the DOM typings; the poster is the whole experience for these visitors.
const saveData = typeof navigator !== 'undefined' && (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
const enabled = computed(() => isMounted.value && !saveData)
const demoUrl = computed(() => (isDesk.value ? TOUR_URL : PHONE_URL))
const appStyle = computed(() =>
  isDesk.value
    ? { width: `${APP_WIDTH}px`, height: `${APP_HEIGHT}px`, transform: `scale(${scale.value})` }
    : { width: '100%', height: '100%' },
)

const { status, iframeSrc, controlled, hiddenAccounts, goToStep, takeControl, showAccount, resume } = useDemoFrame({ section, frame, enabled, tour: isDesk, demoUrl })

watch(() => props.step, goToStep)

const isLastStep = computed(() => props.step === TOUR_STEPS.at(-1))
const isOpenToVisitor = computed(() => controlled.value || (isDesk.value && isLastStep.value))
const isShown = (name: DemoAccount) => !hiddenAccounts.value.includes(name)

watch(controlled, (isControlled) => {
  if (isControlled) track('button_click', { name: 'demo_take_control', section: 'demo' })
})
</script>

<template>
  <div ref="section" class="flex min-w-0 flex-col gap-3.5 desk:min-h-0">
    <div class="flex flex-wrap items-center gap-2 tablet:gap-2.5">
      <p class="mr-1.5 font-semibold max-tablet:w-full">Your accounts</p>
      <button
        v-for="account in SAMPLE_ACCOUNTS"
        :key="account.name"
        type="button"
        :aria-pressed="isShown(account.name)"
        :disabled="status !== 'ready'"
        class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border bg-white px-3 text-sm font-medium tablet:gap-2.5 tablet:px-[15px] tablet:text-[15px]"
        :class="!isShown(account.name) && 'text-[#625b7a]'"
        @click="showAccount(account.name, !isShown(account.name))"
        v-bind="trackClick('demo_account')"
      >
        <span class="relative h-[18px] w-[30px] rounded-full transition-colors" :style="{ background: isShown(account.name) ? account.color : '#cfc9de' }">
          <span class="absolute top-0.5 left-0.5 size-3.5 rounded-full bg-white transition-transform" :class="isShown(account.name) && 'translate-x-3'" />
        </span>
        {{ account.name }}
      </button>
    </div>

    <div ref="area" class="desk:min-h-0 desk:flex-1">
      <div class="relative h-[clamp(420px,70svh,700px)] w-full overflow-hidden rounded-[20px] border border-[#d9d2ee] bg-white shadow-[0_40px_80px_-46px_rgba(50,30,120,0.6)] desk:h-auto desk:w-auto" :style="boxStyle">
        <picture>
          <source media="(max-width: 749px)" srcset="/landing/demo-poster-phone.webp">
          <source media="(max-width: 1149px)" srcset="/landing/demo-poster-tablet.webp">
          <img
            src="/landing/demo-poster.webp"
            srcset="/landing/demo-poster.webp 1x, /landing/demo-poster@2x.webp 2x"
            alt="Planify with events from several accounts"
            width="1280"
            height="800"
            loading="lazy"
            decoding="async"
            class="absolute inset-0 size-full object-cover object-top-left transition-opacity duration-300"
            :class="status === 'ready' ? 'opacity-0' : 'opacity-100'"
          >
        </picture>

        <iframe
          v-if="iframeSrc"
          ref="frame"
          :src="iframeSrc"
          title="Interactive Planify demo"
          loading="lazy"
          sandbox="allow-scripts"
          class="absolute top-0 left-0 origin-top-left border-0 transition-opacity duration-300"
          :style="appStyle"
          :class="[status === 'ready' ? 'opacity-100' : 'opacity-0', !(status === 'ready' && isOpenToVisitor) && 'pointer-events-none']"
        />

        <button
          v-if="status === 'ready' && !isOpenToVisitor"
          type="button"
          class="group absolute inset-0 flex cursor-pointer items-end justify-center pb-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-deep"
          @click="takeControl"
        >
          <span class="rounded-full bg-foreground px-4 py-2 text-[13px] font-semibold text-white shadow-lg transition-opacity desk:opacity-0 desk:group-hover:opacity-100 desk:group-focus-visible:opacity-100">
            {{ isDesk ? 'Click to try it yourself' : 'Tap to try it' }}
          </span>
        </button>
      </div>
    </div>

    <div class="flex min-h-[50px] items-center gap-6 max-desk:justify-center" :style="isDesk ? { width: boxStyle?.width } : undefined">
      <div class="mr-auto flex gap-2 max-desk:hidden" aria-hidden="true">
        <span v-for="tourStep in TOUR_STEPS" :key="tourStep" class="h-1.5 w-[34px] rounded-full transition-colors" :class="tourStep <= step ? 'bg-primary-deep' : 'bg-[#cfc6ee]'" />
      </div>
      <button
        v-if="controlled && !(isDesk && isLastStep)"
        type="button"
        class="min-h-11 cursor-pointer font-semibold desk:text-primary-deep max-desk:rounded-xl max-desk:border max-desk:border-border max-desk:bg-white max-desk:px-5 max-desk:text-sm"
        @click="resume"
        v-bind="trackClick('demo_resume')"
      >
        {{ isDesk ? 'Continue the tour' : 'Done' }}
      </button>
      <a
        v-if="!isDesk || status === 'fallback' || saveData"
        :href="demoUrl"
        v-bind="trackClick('demo_open')"
        target="_blank"
        rel="noopener"
        class="py-3 text-sm font-semibold text-primary-deep underline-offset-4 hover:underline"
      >
        {{ isDesk ? 'Open the live demo' : 'Open full screen' }}
      </a>
      <button
        type="button"
        class="inline-flex min-h-[50px] cursor-pointer items-center rounded-[13px] border border-border bg-white px-6 font-semibold transition-colors hover:border-primary-deep max-desk:hidden"
        @click="emit('skip')"
        v-bind="trackClick(isLastStep ? 'demo_continue' : 'demo_skip')"
      >
        {{ isLastStep ? 'Continue' : 'Skip the tour' }}
      </button>
    </div>
  </div>
</template>
