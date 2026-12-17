<script setup lang="ts">
defineProps<{ title: string; text: string }>()

const highlights = [
  { icon: 'lucide:calendar-days', text: 'Up to 3 Google accounts on one calendar' },
  { icon: 'lucide:notebook-pen', text: 'Notes inside every meeting' },
  { icon: 'lucide:bell', text: 'One feed of invites and changes' },
  { icon: 'lucide:lock', text: 'Only you can see your data' },
  { icon: 'lucide:circle-check', text: 'Free, with no paid plan' },
]
</script>

<template>
  <div class="bg-primary w-full hidden lg:flex items-center justify-center p-12">
    <div class="flex flex-col gap-12 text-white max-w-[420px] w-full">
      <div class="flex flex-col gap-6">
        <h2 class="text-5xl font-medium">{{ title }}</h2>
        <p>{{ text }}</p>
      </div>

      <ul class="flex flex-col gap-4">
        <li v-for="highlight in highlights" :key="highlight.text" class="flex gap-3 items-center">
          <span class="rounded-full bg-[rgba(255,255,255,0.20)] w-8 h-8 flex items-center justify-center shrink-0">
            <SupaIcon :name="highlight.icon" />
          </span>

          <p>{{ highlight.text }}</p>
        </li>
      </ul>
    </div>
  </div>
</template>
