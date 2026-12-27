<script setup lang="ts">
import { SAMPLE_ACCOUNTS } from '../accounts'
import { useCalmMotion } from '../composables/useCalmMotion'

const APART_MS = 2200
const TOGETHER_MS = 6500
const FIRST_MS = 1300

const events = [
  { time: '09:00', title: 'Acme standup', account: 0, row: 0 },
  { time: '11:00', title: 'Client call', account: 0, row: 1 },
  { time: '11:30', title: 'Design sync', account: 1, row: 0 },
  { time: '14:00', title: 'Studio review', account: 1, row: 1 },
  { time: '16:00', title: 'Dentist', account: 2, row: 0 },
  { time: '18:00', title: 'Yoga class', account: 2, row: 1 },
].map((event, index) => ({
  ...event,
  ...SAMPLE_ACCOUNTS[event.account]!,
  style: {
    '--color': SAMPLE_ACCOUNTS[event.account]!.color,
    '--delay': `${index * 70}ms`,
    '--x': `${event.account * 34.5}cqw`,
    '--y': `${116 + event.row * 62 + event.account * 31}px`,
    '--day-y': `${62 + index * 58}px`,
  },
}))

const stage = useTemplateRef('stage')
const isOnScreen = useElementVisibility(stage)
const isCalm = useCalmMotion()
const isTogether = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

const flip = () => {
  isTogether.value = !isTogether.value
  timer = setTimeout(flip, isTogether.value ? TOGETHER_MS : APART_MS)
}

watch([isCalm, isOnScreen], ([calm, onScreen]) => {
  clearTimeout(timer)
  if (calm) isTogether.value = true
  else if (onScreen) timer = setTimeout(flip, isTogether.value ? TOGETHER_MS : FIRST_MS)
})

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div
    ref="stage"
    class="stage relative h-[430px] text-[13px] tablet:text-[15px]"
    :class="{ together: isTogether }"
    role="img"
    aria-label="Events from three Google accounts come together in one day"
    data-testid="hero-day"
  >
    <div class="day absolute inset-0 rounded-[22px] border border-[#d9d2ee] bg-white px-6 py-[18px] shadow-[0_40px_80px_-46px_rgba(50,30,120,0.6)]">
      <b class="text-[19px]">Tuesday, 22 December</b>
    </div>
    <div v-for="(account, index) in SAMPLE_ACCOUNTS" :key="account.name" class="name absolute top-[76px] flex w-[31%] items-center gap-2 font-semibold" :style="{ left: `${index * 34.5}%` }">
      <span class="size-[11px] shrink-0 rounded-full" :style="{ background: account.color }" />
      {{ account.name }}
    </div>
    <template v-for="event in events" :key="event.time">
      <span class="time absolute left-6 font-semibold" :style="event.style">{{ event.time }}</span>
      <div class="event absolute h-[50px] overflow-hidden rounded-[9px] border-l-[5px] px-2 py-2 leading-[1.1] font-semibold tablet:px-3" :style="event.style">
        {{ event.title }}
        <span class="mt-[3px] block text-xs font-normal text-[#625b7a]">{{ event.name }}</span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.stage {
  container-type: inline-size;
}

.stage > * {
  transition: translate 0.9s cubic-bezier(0.3, 0.8, 0.3, 1), width 0.9s cubic-bezier(0.3, 0.8, 0.3, 1), opacity 0.5s;
}

.day,
.time {
  opacity: 0;
}

.together .day,
.together .time {
  opacity: 1;
}

.together .name {
  opacity: 0;
}

.time {
  top: calc(var(--day-y) + 13px);
}

.together .time {
  transition-delay: 0.7s;
}

.event {
  left: 0;
  top: 0;
  translate: var(--x) var(--y);
  width: 31%;
  border-color: var(--color);
  background: color-mix(in srgb, var(--color) 15%, white);
  transition-delay: var(--delay);
}

.together .event {
  translate: 78px var(--day-y);
  width: calc(100% - 102px);
}

@media (prefers-reduced-motion: reduce) {
  .stage > * {
    transition: none;
  }
}
</style>
