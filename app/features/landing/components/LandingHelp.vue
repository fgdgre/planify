<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { trackClick, trackSection } from '@shared/lib/analytics'
import LandingIdeaModal from './LandingIdeaModal.vue'

const isOpen = ref(false)
const button = useTemplateRef<HTMLButtonElement>('button')

const close = () => {
  isOpen.value = false
  button.value?.focus()
}
</script>

<template>
  <section id="help" v-bind="trackSection('help')" class="border-t border-border">
    <div class="mx-auto grid max-w-[1260px] gap-7 px-5 py-14 tablet:px-10 tablet:py-24 desk:grid-cols-2 desk:items-center desk:gap-20">
      <div>
        <h2 class="text-[29px] leading-[1.08] font-bold tracking-[-0.03em] text-balance tablet:text-[46px]">Like Planify? Help shape it</h2>
        <p class="mt-4 text-[17px] leading-[1.55] text-pretty text-[#5c5573] tablet:text-xl">
          Planify is built in public by two students. Tell us what is missing, or look at how it works inside.
        </p>
      </div>
      <div class="flex flex-wrap gap-3 desk:justify-end">
        <button
          ref="button"
          type="button"
          data-testid="help-idea"
          class="inline-flex min-h-[50px] cursor-pointer items-center rounded-[13px] bg-primary-deep px-6 font-semibold text-white transition-colors hover:bg-[#503f9f]"
          @click="isOpen = true"
          v-bind="trackClick('help_idea')"
        >
          Share an idea
        </button>
        <a
          href="https://github.com/fgdgre/planify"
          target="_blank"
          rel="noopener"
          class="inline-flex min-h-[50px] items-center rounded-[13px] border border-border px-6 font-semibold transition-colors hover:bg-[#f7f5fd]"
          v-bind="trackClick('help_code')"
        >
          See the code on GitHub
        </a>
      </div>
    </div>
    <LandingIdeaModal v-if="isOpen" @close="close" />
  </section>
</template>
