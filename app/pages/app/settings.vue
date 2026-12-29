<script setup lang="ts">
import { INTERNAL_SOURCE_ID } from '@entities/calendar'
import { AccountEmail, SignInWays } from '@features/auth'
import { ClockSettings, DefaultPriorityField, EventColorSettings, TimeZoneSettings } from '@features/settings'
import { GoogleAccountSettings, NotificationSettings, useSectionTabs, useSettingsPage } from '@widgets/settings'
import { AssistantSettings } from '@features/integrations/assistants'
import { TemplateSettings } from '@features/event-templates'
import { FEEDBACK_SECTION_ID, FeedbackForm, isFeedbackSectionHash, scrollToFeedbackSection } from '@features/feedback'

definePageMeta({
  title: 'Settings',
  layout: 'app',
})

const {
  accounts,
  accountsStatus,
  isLoading,
  isConnecting,
  connectGoogle,
  deleteAccount,
} = useSettingsPage()

const CATEGORIES = [
  { value: 'integrations', label: 'Integrations' },
  { value: 'appearance', label: 'Appearance' },
  { value: 'templates', label: 'Templates' },
  { value: 'date-and-time', label: 'Date and time' },
  { value: 'notifications', label: 'Notifications' },
  { value: 'account', label: 'Account' },
  { value: FEEDBACK_SECTION_ID, label: 'Feedback' },
]

const scrollContainer = useTemplateRef<HTMLElement>('scrollContainer')
const { activeSection, goToSection } = useSectionTabs(scrollContainer, CATEGORIES.map((category) => category.value))

const route = useRoute()

const showFeedbackWhenAsked = () => {
  if (isFeedbackSectionHash(route.hash)) scrollToFeedbackSection()
}

onMounted(showFeedbackWhenAsked)
watch(accountsStatus, showFeedbackWhenAsked, { flush: 'post', once: true })
watch(() => route.hash, showFeedbackWhenAsked)
</script>

<template>
  <div ref="scrollContainer" class="relative min-h-0 flex-1 overflow-auto" data-testid="settings-scroll">
    <div class="desk:grid desk:grid-cols-[minmax(160px,1fr)_minmax(0,720px)_minmax(160px,1fr)]">
      <div
        class="sticky top-0 z-10 border-b border-border bg-background px-2 py-2 desk:top-4 desk:mt-4 desk:w-[156px] desk:self-start desk:justify-self-end desk:rounded-md desk:border desk:p-1"
        data-testid="settings-tabs"
      >
        <SupaSectionTabs
          :options="CATEGORIES"
          :active="activeSection"
          label="Settings sections"
          test-id-prefix="settings-tab"
          @select="goToSection"
        />
      </div>

      <div class="mx-auto w-full min-w-0 max-w-[720px] space-y-10 p-4 pb-16" data-testid="settings-content">
        <section id="integrations" class="scroll-mt-20 space-y-8 desk:scroll-mt-4">
          <h2 class="text-2xl font-semibold">Integrations</h2>

          <div id="google-calendar" class="scroll-mt-20 desk:scroll-mt-4">
            <GoogleAccountSettings
              :accounts="accounts"
              :status="accountsStatus"
              :is-busy="isLoading"
              :is-connecting="isConnecting"
              @connect="connectGoogle"
              @disconnect="deleteAccount"
            />
          </div>

          <div id="own-events" class="flex scroll-mt-20 flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-6 desk:scroll-mt-4">
            <div>
              <h3 class="text-base font-medium">Your own events</h3>
              <p class="mt-1 text-sm text-muted-foreground">
                Events you create in Planify. They have this priority until you choose another one for an event.
              </p>
            </div>
            <DefaultPriorityField :source-id="INTERNAL_SOURCE_ID" class="w-full shrink-0 tablet:w-36" />
          </div>

          <div id="assistants" class="scroll-mt-20 space-y-4 desk:scroll-mt-4">
            <div>
              <h3 class="text-base font-medium">AI assistants</h3>
              <p class="text-sm text-muted-foreground mt-1">
                Let an assistant such as Claude read your events and notes and answer questions about them. It only reads until you let it make changes.
              </p>
            </div>

            <AssistantSettings />
          </div>
        </section>

        <section id="appearance" class="scroll-mt-20 space-y-8 border-t border-border pt-10 desk:scroll-mt-4">
          <h2 class="text-2xl font-semibold">Appearance</h2>

          <div id="event-colors" class="scroll-mt-20 space-y-4 desk:scroll-mt-4">
            <div>
              <h3 class="text-base font-medium">Event Colors</h3>
              <p class="text-sm text-muted-foreground mt-1">
                One color for each calendar. Planify picks the background and keeps the text readable.
              </p>
            </div>

            <EventColorSettings />
          </div>
        </section>

        <section id="templates" class="scroll-mt-20 space-y-8 border-t border-border pt-10 desk:scroll-mt-4">
          <h2 class="text-2xl font-semibold">Templates</h2>

          <div class="space-y-4">
            <div>
              <h3 class="text-base font-medium">Event templates</h3>
              <p class="text-sm text-muted-foreground mt-1">
                For events you create again and again. Choose one in a new event and it fills the form.
              </p>
            </div>

            <TemplateSettings />
          </div>
        </section>

        <section id="date-and-time" class="scroll-mt-20 space-y-8 border-t border-border pt-10 desk:scroll-mt-4">
          <h2 class="text-2xl font-semibold">Date and time</h2>

          <div id="time-zone" class="scroll-mt-20 space-y-4 desk:scroll-mt-4">
            <div>
              <h3 class="text-base font-medium">Time zone</h3>
              <p class="text-sm text-muted-foreground mt-1">
                Planify will use it for reminders it sends you. Times in the app follow the time zone of the device you are on.
              </p>
            </div>

            <TimeZoneSettings />
          </div>

          <div id="clock" class="scroll-mt-20 space-y-4 desk:scroll-mt-4">
            <div>
              <h3 class="text-base font-medium">Clock</h3>
              <p class="text-sm text-muted-foreground mt-1">
                How times look everywhere in the app.
              </p>
            </div>

            <ClockSettings />
          </div>
        </section>

        <section id="notifications" class="scroll-mt-20 space-y-8 border-t border-border pt-10 desk:scroll-mt-4">
          <h2 class="text-2xl font-semibold">Notifications</h2>

          <NotificationSettings />
        </section>

        <section id="account" class="scroll-mt-20 space-y-8 border-t border-border pt-10 desk:scroll-mt-4">
          <h2 class="text-2xl font-semibold">Account</h2>

          <div class="space-y-4">
            <div>
              <h3 class="text-base font-medium">Email</h3>
              <p class="text-sm text-muted-foreground mt-1">
                The address you sign in with. To change it, you confirm the old and the new address.
              </p>
            </div>

            <AccountEmail />
          </div>

          <div class="space-y-4">
            <div>
              <h3 class="text-base font-medium">Ways to sign in</h3>
              <p class="text-sm text-muted-foreground mt-1">
                Everything that opens this Planify account.
              </p>
            </div>

            <SignInWays />
          </div>
        </section>

        <section :id="FEEDBACK_SECTION_ID" class="scroll-mt-20 space-y-8 border-t border-border pt-10 desk:scroll-mt-4">
          <h2 class="text-2xl font-semibold">Feedback</h2>

          <div class="space-y-4">
            <div>
              <h3 class="text-base font-medium">Tell us what you think</h3>
              <p class="text-sm text-muted-foreground mt-1">
                An idea, a problem or anything else.
              </p>
            </div>

            <FeedbackForm />
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
