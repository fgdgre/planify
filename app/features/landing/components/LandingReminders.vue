<script setup lang="ts">
import { trackSection } from '@shared/lib/analytics'
</script>

<template>
  <section id="reminders" v-bind="trackSection('reminders')" class="mx-auto grid max-w-[1260px] items-center gap-8 px-5 pb-14 tablet:px-10 tablet:pb-24 desk:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] desk:gap-20">
    <div>
      <h2 class="text-[29px] leading-[1.08] font-bold tracking-[-0.03em] text-balance tablet:text-[46px]">Get reminded where you already read</h2>
      <p class="mt-4 text-[17px] leading-[1.55] text-pretty text-[#5c5573] tablet:text-xl">
        Before a meeting, Telegram sends you the time, the link and your own note. You choose how early, and which news you want there. No Telegram? Your browser can remind you too.
      </p>
    </div>
    <div class="flex flex-col gap-4 text-[15px]">
      <div class="w-[min(360px,88%)] rounded-[18px] rounded-br-[5px] bg-[#e3f1fc] px-[18px] py-3.5 shadow-[0_20px_40px_-28px_rgba(20,60,110,0.7)]">
        <b class="block font-semibold">Client call in 10 minutes</b>
        11:00–12:00, Google Meet<br>
        Your note: ship the reporting export first
      </div>
      <div class="w-[min(360px,88%)] rounded-[18px] rounded-br-[5px] bg-[#e3f1fc] px-[18px] py-3.5 shadow-[0_20px_40px_-28px_rgba(20,60,110,0.7)] max-tablet:self-end tablet:ml-20">
        <b class="block font-semibold">Yoga class is cancelled</b>
        Wednesday 16:00, gmail.com
      </div>
    </div>
  </section>
</template>
