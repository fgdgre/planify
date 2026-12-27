<script setup lang="ts">
import { trackClick, trackSection } from '@shared/lib/analytics'

const examples = [
  { question: 'What did I agree on with Acme?', answer: 'Ship the reporting export first, and come back to the budget by Friday.', source: 'From your note on Client call, Tuesday 11:00' },
  { question: 'When am I free on Thursday?', answer: 'Before 11:00, from 13:30 to 14:00, and after 15:00.', source: 'From acme.com, studio.io and gmail.com' },
  { question: 'What should I prepare for Friday?', answer: 'The Studio demo at 11:00. Your note says: show the new flow before the slides.', source: 'From your event and its note' },
]
const picked = ref(0)
</script>

<template>
  <section id="assistant" v-bind="trackSection('assistant')" class="bg-[#2a2057] text-white">
    <div class="mx-auto grid max-w-[1260px] items-center gap-8 px-5 py-14 tablet:px-10 tablet:py-24 desk:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] desk:gap-20">
      <div>
        <h2 class="text-[29px] leading-[1.08] font-bold tracking-[-0.03em] text-balance tablet:text-[46px]">Ask your own assistant about all of it</h2>
        <p class="mt-4 text-[17px] leading-[1.55] text-pretty text-[#cdc4f2] tablet:text-xl">
          Connect Claude or another assistant that supports MCP. It only reads until you allow more, and you can restore what it changed.
        </p>
      </div>
      <div>
        <div class="flex flex-wrap gap-2.5">
          <button
            v-for="(example, index) in examples"
            :key="example.question"
            type="button"
            :aria-pressed="picked === index"
            class="min-h-11 cursor-pointer rounded-[14px] border px-4 py-2 text-left text-[15px] font-medium transition-colors"
            :class="picked === index ? 'border-white bg-white text-[#2a2057]' : 'border-[#5a4c9c]'"
            @click="picked = index"
            v-bind="trackClick('assistant_question')"
          >
            {{ example.question }}
          </button>
        </div>
        <div class="mt-[18px] min-h-[130px] border-t border-[#4a3d87] pt-[18px]" aria-live="polite">
          <p class="text-lg">{{ examples[picked]!.answer }}</p>
          <p class="mt-2.5 text-sm text-[#cdc4f2]">{{ examples[picked]!.source }}</p>
        </div>
      </div>
    </div>
  </section>
</template>
