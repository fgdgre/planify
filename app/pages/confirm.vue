<script setup lang="ts">
import { trackClick } from '@shared/lib/analytics'
import { ROUTES } from "@shared/constants/routes";
import { useUserStore } from "@entities/user";

definePageMeta({
  layout: 'login',
})

const userStore = useUserStore()
const route = useRoute()

const hasLinkError = computed(() =>
  Boolean(route.query.error || route.query.error_code || /(^#|&)error(_code)?=/.test(route.hash)),
)
const isHalfDone = computed(() => !hasLinkError.value && /(^#|&)message=/.test(route.hash))
const isFromEmailLink = computed(() => !hasLinkError.value && Boolean(route.query.code || route.query.token_hash))

// If a session becomes available (e.g. user signs in on another tab), redirect.
watchEffect(() => {
  if (userStore.user && !isHalfDone.value) navigateTo(ROUTES.HOME)
})

onMounted(() => {
  if (isFromEmailLink.value) {
    setTimeout(() => navigateTo(ROUTES.LOGIN), 1200)
  }
})
</script>

<template>
  <div class="flex flex-col h-full justify-center items-center max-w-96 w-full mx-auto gap-4">
    <div class="text-center space-y-3">
      <template v-if="hasLinkError">
        <div data-testid="confirm-link-error">This confirmation link is invalid or has expired</div>
        <p class="text-sm text-muted-foreground">
          Sign in to continue, or sign up again to get a new link.
        </p>
        <NuxtLink
          :to="ROUTES.LOGIN"
          v-bind="trackClick('confirm_to_login')"
          class="text-sm underline underline-offset-4 text-foreground hover:opacity-70"
        >
          Go to sign in
        </NuxtLink>
      </template>
      <template v-else-if="isHalfDone">
        <div data-testid="confirm-half-done">This address is confirmed</div>
        <p class="text-sm text-muted-foreground">Now open the link we sent to your other address.</p>
      </template>
      <template v-else-if="isFromEmailLink">
        <div class="flex gap-2 items-center justify-center">
          Almost done <SupaSpinner />
        </div>
        <p class="text-sm text-muted-foreground">Taking you to sign in…</p>
      </template>
      <template v-else>
        <div class="flex gap-2 items-center justify-center">
          Confirming your email <SupaSpinner />
        </div>
        <p class="text-sm text-muted-foreground">
          Check your inbox and click the link we sent you.
        </p>
        <NuxtLink
          :to="ROUTES.LOGIN"
          v-bind="trackClick('confirm_to_login')"
          class="text-sm underline underline-offset-4 text-foreground hover:opacity-70"
        >
          Already confirmed? Sign in
        </NuxtLink>
      </template>
    </div>
  </div>
</template>
