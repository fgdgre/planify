<script setup lang="ts">
import { trackSection } from '@shared/lib/analytics'
import { SAMPLE_ACCOUNTS } from '../accounts'

const FIRST_HOUR = 9
const HOURS = 8
const ASKED = 14

const busy = [
  { account: 0, from: 11, to: 12.5 },
  { account: 2, from: 12.5, to: 13.5 },
  { account: 1, from: 14, to: 15 },
].map(({ account, from, to }) => ({
  ...SAMPLE_ACCOUNTS[account]!,
  style: { left: `${((from - FIRST_HOUR) / HOURS) * 100}%`, width: `${((to - from) / HOURS) * 100}%`, background: SAMPLE_ACCOUNTS[account]!.color },
}))
const asked = `${((ASKED - FIRST_HOUR) / HOURS) * 100}%`
</script>

<template>
  <section id="free-time" tabindex="-1" v-bind="trackSection('free_time')" class="mx-auto grid max-w-[1260px] scroll-mt-16 items-center gap-8 px-5 py-14 outline-none tablet:px-10 tablet:py-24 desk:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] desk:gap-20">
    <div>
      <h2 class="text-[29px] leading-[1.08] font-bold tracking-[-0.03em] text-balance tablet:text-[46px]">Answer "are you free?" after one look</h2>
      <p class="mt-4 text-[17px] leading-[1.55] text-pretty text-[#5c5573] tablet:text-xl">
        Every account knows only its part of your day. Planify lays them over each other, marks overlaps and shows the free time.
      </p>
    </div>
    <div>
      <p class="w-max max-w-[88%] rounded-[18px] rounded-bl-[5px] bg-[#efebfb] px-[18px] py-3 font-medium">Can we talk on Thursday at 2?</p>
      <div class="mt-6 text-[15px]" role="img" aria-label="Three calendars for Thursday. At 14:00 one of them is taken, 15:00 is free in all of them.">
        <div v-for="block in busy" :key="block.name" class="my-2.5 grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3 tablet:grid-cols-[86px_minmax(0,1fr)]">
          <span>{{ block.name }}</span>
          <div class="relative h-9 rounded-[9px] bg-[#f7f5fd]"><span class="absolute inset-y-0 rounded-lg" :style="block.style" /></div>
        </div>
        <div class="mt-[18px] grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3 font-bold tablet:grid-cols-[86px_minmax(0,1fr)]">
          <span>Planify</span>
          <div class="relative h-[54px] rounded-[9px] bg-[#efebfb]">
            <span v-for="block in busy" :key="block.name" class="absolute inset-y-0 rounded-lg" :style="block.style" />
            <span class="absolute -inset-y-2 border-l-[3px] border-foreground" :style="{ left: asked }" />
          </div>
        </div>
        <div class="mt-2 flex justify-between pl-[84px] text-sm text-[#5c5573] tablet:pl-[98px]"><span v-for="hour in [9, 11, 13, 15, 17]" :key="hour">{{ hour }}</span></div>
      </div>
      <p class="mt-5 ml-auto w-max max-w-[88%] rounded-[18px] rounded-br-[5px] bg-primary-deep px-[18px] py-3 font-medium text-white">2 is taken. How about 3?</p>
    </div>
  </section>
</template>
