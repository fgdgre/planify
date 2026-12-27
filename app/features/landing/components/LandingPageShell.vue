<script setup lang="ts">
import LandingNav from './LandingNav.vue'
import LandingFooter from './LandingFooter.vue'

useHead({
  link: [
    { rel: 'preload', href: '/fonts/inter-latin-var.woff2', as: 'font', type: 'font/woff2', crossorigin: '' },
  ],
})
</script>

<template>
  <div class="landing font-['Inter','Inter_fallback',sans-serif] bg-white text-foreground">
    <LandingNav />
    <main>
      <slot />
    </main>
    <LandingFooter />
  </div>
</template>
