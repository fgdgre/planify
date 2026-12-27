<script setup lang="ts">
import { landingEffects } from '../effects'
import { useCalmMotion } from '../composables/useCalmMotion'

const sources = [
  { name: 'acme.com', info: 'Client calendar', icon: 'lucide:calendar', color: '#e5484d', x: 9, y: 14 },
  { name: 'studio.io', info: 'Client calendar', icon: 'lucide:calendar', color: '#30a46c', x: 24, y: 48 },
  { name: 'gmail.com', info: 'Personal calendar', icon: 'lucide:calendar', color: '#3e7bfa', x: 9, y: 82 },
  { name: 'Notes', info: 'What you agreed on', icon: 'lucide:notebook-pen', color: '#9688CF', x: 91, y: 14 },
  { name: 'Invitations', info: 'From every account', icon: 'lucide:mail', color: '#e2a336', x: 76, y: 48 },
  { name: 'Cancelled', info: 'What is off today', icon: 'lucide:calendar-x', color: '#d6409f', x: 91, y: 82 },
]

const PHONE_X = 15
const CENTER = { x: 50, y: 45 }

const pathFrom = (x: number, y: number) => {
  const bend = (x + CENTER.x) / 2
  return `M ${x} ${y} C ${bend} ${y}, ${bend} ${CENTER.y}, ${CENTER.x} ${CENTER.y}`
}

const phoneX = (x: number) => (x < CENTER.x ? PHONE_X : 100 - PHONE_X)

const layouts = [
  { name: 'phone', class: 'tablet:hidden', paths: sources.map((source) => pathFrom(phoneX(source.x), source.y)) },
  { name: 'wide', class: 'hidden tablet:block', paths: sources.map((source) => pathFrom(source.x, source.y)) },
]

const day = [
  { color: '#e5484d', width: 22 },
  { color: '#3e7bfa', width: 12 },
  { color: '#30a46c', width: 26 },
  { color: '#9688CF', width: 18 },
  { color: '#e2a336', width: 10 },
]

const isCalm = useCalmMotion()
const isMoving = computed(() => landingEffects.merge && !isCalm.value)
</script>

<template>
  <div class="stage relative mx-auto h-[330px] w-full max-w-[1180px] tablet:h-[360px]" :class="{ moving: isMoving }" data-testid="hero-stage" aria-hidden="true">
    <svg
      v-for="layout in layouts"
      :key="layout.name"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      fill="none"
      class="absolute inset-0 size-full"
      :class="layout.class"
    >
      <template v-for="(path, index) in layout.paths" :key="path">
        <path :d="path" :stroke="sources[index]!.color" stroke-opacity="0.28" stroke-width="1.5" vector-effect="non-scaling-stroke" />
        <path
          :d="path"
          pathLength="100"
          class="pulse"
          :stroke="sources[index]!.color"
          stroke-width="3"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
          :style="{ '--delay': `${index * -0.9}s` }"
        />
      </template>
    </svg>

    <div class="absolute top-[45%] left-1/2 -translate-x-1/2 -translate-y-1/2">
      <span v-for="ring in 3" :key="ring" class="ring absolute inset-0 rounded-[30px] border" :style="{ '--ring': ring }" />
      <div class="relative grid size-[84px] place-items-center rounded-[26px] border border-white bg-white shadow-[0_24px_70px_-18px_rgba(111,95,184,0.75)] tablet:size-[112px] tablet:rounded-[30px]">
        <SupaLogo class="size-11 tablet:size-14" />
      </div>
    </div>

    <div class="absolute top-[82%] left-1/2 w-[118px] -translate-x-1/2 -translate-y-1/2 tablet:w-[320px]">
      <div class="flex h-3 gap-1 overflow-hidden rounded-full bg-white p-0.5 shadow-[0_10px_30px_-10px_rgba(111,95,184,0.5)] tablet:h-4">
        <span
          v-for="(part, index) in day"
          :key="part.color"
          class="part h-full rounded-full"
          :style="{ width: `${part.width}%`, background: part.color, '--delay': `${index * 0.18}s` }"
        />
      </div>
      <p class="mt-2.5 text-center text-[11px] font-medium text-placeholder tablet:text-[13px]">Your whole day, in one line</p>
    </div>

    <div
      v-for="(source, index) in sources"
      :key="source.name"
      class="source absolute -translate-x-1/2 -translate-y-1/2"
      :style="{ '--x': `${source.x}%`, '--phone-x': `${phoneX(source.x)}%`, top: `${source.y}%` }"
    >
      <div class="float flex items-center gap-2.5 rounded-2xl border border-border bg-white/90 p-2 text-left shadow-[0_18px_40px_-20px_rgba(0,0,0,0.35)] backdrop-blur-sm tablet:py-2.5 tablet:pr-4 tablet:pl-2.5" :style="{ '--delay': `${index * -1.1}s` }">
        <span class="hidden size-9 flex-none place-items-center rounded-[10px] tablet:grid" :style="{ background: `${source.color}1f` }">
          <SupaIcon :name="source.icon" mode="svg" size="sm" :style="{ color: source.color }" />
        </span>
        <span class="size-2 flex-none rounded-full tablet:hidden" :style="{ background: source.color }" />
        <span class="text-[11px] leading-tight font-semibold tablet:text-[13px]">
          {{ source.name }}
          <small class="mt-0.5 hidden text-[11px] font-normal whitespace-nowrap text-placeholder tablet:block">{{ source.info }}</small>
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.source {
  left: var(--phone-x);
}

@media (min-width: 768px) {
  .source {
    left: var(--x);
  }
}

.ring {
  border-color: var(--primary);
  opacity: calc(0.5 - var(--ring) * 0.12);
  scale: calc(1 + var(--ring) * 0.28);
}

.pulse {
  stroke-dasharray: 5 95;
  stroke-dashoffset: -45;
}

.moving .pulse {
  animation: flow 4.5s linear var(--delay) infinite;
}

.moving .float {
  animation: float 6s ease-in-out var(--delay) infinite;
}

.moving .ring {
  border-color: var(--primary);
  animation: ring 3.6s ease-out calc(var(--ring) * 1.2s) infinite backwards;
}

.moving .part {
  transform-origin: left;
  animation: fill 7s cubic-bezier(.2, .8, .2, 1) var(--delay) infinite backwards;
}

@keyframes flow {
  to { stroke-dashoffset: -145; }
}

@keyframes float {
  50% { translate: 0 -8px; }
}

@keyframes ring {
  from { opacity: 0.7; scale: 1; }
  to { opacity: 0; scale: 2.1; }
}

@keyframes fill {
  from { scale: 0 1; opacity: 0; }
  14%, 88% { scale: 1 1; opacity: 1; }
  to { scale: 1 1; opacity: 0; }
}
</style>
