<script setup lang="ts">
import { trackSection } from '@shared/lib/analytics'

const lists = [
  { title: 'Planify fits you when', items: ['you have two or three Google accounts', 'nobody is going to share those calendars with you', 'you want private notes next to your meetings'] },
  { title: 'It does not fit when', items: ['you need Outlook or iCloud', 'you want to edit Google events in Planify', 'your team should see your notes'] },
]
</script>

<template>
  <section id="fit" v-bind="trackSection('fit')" class="bg-[#f7f5fd]">
    <div class="mx-auto grid max-w-[1260px] gap-9 px-5 py-12 tablet:grid-cols-2 tablet:px-10 tablet:py-20 desk:gap-20">
      <div v-for="list in lists" :key="list.title">
        <h2 class="text-2xl leading-[1.1] font-bold tracking-[-0.03em] tablet:text-[34px]">{{ list.title }}</h2>
        <ul class="mt-4">
          <li v-for="item in list.items" :key="item" class="border-t border-border py-3">{{ item }}</li>
        </ul>
      </div>
    </div>
  </section>
</template>
