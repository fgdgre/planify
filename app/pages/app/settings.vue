<script setup lang="ts">
import { trackClick } from '@shared/lib/analytics'
import { AccountNameField, EventColorSettings, TimeZoneSettings } from '@features/settings'
import { useSectionTabs, useSettingsPage } from '@widgets/settings'
import { NotificationSettings } from '@features/notification-center'
import { AssistantSettings } from '@features/integrations/assistants'
import { TelegramSettings } from '@features/integrations/telegram'
import { FEEDBACK_SECTION_ID, FeedbackForm, isFeedbackSectionHash, scrollToFeedbackSection } from '@features/feedback'

definePageMeta({
  title: 'Settings',
  layout: 'app',
})

const {
  accounts,
  isLoading,
  connectGoogle,
  deleteAccount,
  isColorsDirty,
  isColorsSaving,
  colorsSaveSignal,
  colorsDiscardSignal,
  requestColorsSave,
  requestColorsDiscard,
} = useSettingsPage()

const CATEGORIES = [
  { value: 'integrations', label: 'Integrations' },
  { value: 'appearance', label: 'Appearance' },
  { value: 'date-and-time', label: 'Date and time' },
  { value: 'reminders', label: 'Reminders' },
  { value: 'notifications', label: 'Notifications' },
  { value: FEEDBACK_SECTION_ID, label: 'Feedback' },
]

const scrollContainer = useTemplateRef<HTMLElement>('scrollContainer')
const { activeSection, goToSection } = useSectionTabs(scrollContainer, CATEGORIES.map((category) => category.value))

const route = useRoute()

const showFeedbackWhenAsked = () => {
  if (isFeedbackSectionHash(route.hash)) scrollToFeedbackSection()
}

onMounted(showFeedbackWhenAsked)
watch(() => route.hash, showFeedbackWhenAsked)
</script>

<template>
  <div ref="scrollContainer" class="flex-1 overflow-auto" data-testid="settings-scroll">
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

          <div id="google-calendar" class="scroll-mt-20 space-y-4 desk:scroll-mt-4">
            <div>
              <h3 class="text-base font-medium">Google Calendar</h3>
            </div>

            <SupaButton
              v-if="accounts.length < 3"
              color="primary"
              @click="connectGoogle"
              v-bind="trackClick('settings_connect_google')"
            >
              Connect Google account
            </SupaButton>

            <p v-if="isLoading" class="text-sm text-muted-foreground">Loading...</p>

            <div v-if="accounts.length" class="flex flex-col tablet:flex-row gap-4 w-full">
              <div
                v-for="account in accounts"
                :key="account.id"
                class="rounded-md border border-border p-4 space-y-2 flex-1"
              >
                <p class="font-semibold text-sm">{{ account.display_name || account.email }}</p>
                <p class="text-xs text-muted-foreground">{{ account.email }}</p>
                <AccountNameField :account="account" />
                <SupaButton
                  color="error"
                  size="sm"
                  :loading="isLoading"
                  @click="deleteAccount(account.id)"
                  v-bind="trackClick('settings_disconnect_google')"
                >
                  Delete account
                </SupaButton>
              </div>
            </div>

            <p v-else-if="!isLoading" class="text-sm text-muted-foreground">
              No connected Google accounts yet.
            </p>
          </div>

          <div id="assistants" class="scroll-mt-20 space-y-4 desk:scroll-mt-4">
            <div>
              <h3 class="text-base font-medium">AI assistants</h3>
              <p class="text-sm text-muted-foreground mt-1">
                Let an assistant such as Claude read your events and notes and answer questions about them. It cannot change anything.
              </p>
            </div>

            <AssistantSettings />
          </div>
        </section>

        <section id="appearance" class="scroll-mt-20 space-y-8 border-t border-border pt-10 desk:scroll-mt-4">
          <h2 class="text-2xl font-semibold">Appearance</h2>

          <div id="event-colors" class="scroll-mt-20 space-y-4 desk:scroll-mt-4">
            <div class="flex flex-col tablet:flex-row tablet:items-start justify-between gap-4">
              <div>
                <h3 class="text-base font-medium">Event Colors</h3>
                <p class="text-sm text-muted-foreground mt-1">
                  Customize the color for each calendar source. Changes are previewed instantly.
                </p>
              </div>

              <div v-if="isColorsDirty" class="flex items-center gap-2 shrink-0">
                <SupaButton
                  variant="transparent"
                  :disabled="isColorsSaving"
                  @click="requestColorsDiscard"
                >
                  Discard
                </SupaButton>
                <SupaButton
                  color="primary"
                  :loading="isColorsSaving"
                  @click="requestColorsSave"
                  v-bind="trackClick('settings_save')"
                >
                  Save changes
                </SupaButton>
              </div>
            </div>

            <EventColorSettings
              :save-signal="colorsSaveSignal"
              :discard-signal="colorsDiscardSignal"
              @update:dirty="(value) => (isColorsDirty = value)"
              @update:saving="(value) => (isColorsSaving = value)"
            />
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
        </section>

        <section id="reminders" class="scroll-mt-20 space-y-8 border-t border-border pt-10 desk:scroll-mt-4">
          <h2 class="text-2xl font-semibold">Reminders</h2>

          <div id="telegram" class="scroll-mt-20 space-y-4 desk:scroll-mt-4">
            <div>
              <h3 class="text-base font-medium">Telegram</h3>
              <p class="text-sm text-muted-foreground mt-1">
                Get a message in Telegram before an event starts and when something changes in your calendars.
              </p>
            </div>

            <TelegramSettings />
          </div>
        </section>

        <section id="notifications" class="scroll-mt-20 space-y-8 border-t border-border pt-10 desk:scroll-mt-4">
          <h2 class="text-2xl font-semibold">Notifications</h2>

          <div class="space-y-4">
            <div>
              <h3 class="text-base font-medium">What notifies you</h3>
              <p class="text-sm text-muted-foreground mt-1">
                Turn off the types you don't want to see. Your own actions always stay in the Log.
              </p>
            </div>

            <NotificationSettings />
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
