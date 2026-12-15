<script setup lang="ts">
import { ROUTES } from '@shared/constants/routes'
import { trackClick, trackSection, type TrackedSection } from '@shared/lib/analytics'

interface FeatureDetail {
  id: string
  section: TrackedSection
  label: string
  title: string
  text: string
  points: { title: string; text: string }[]
  link: { to: string; text: string }
}

const features: FeatureDetail[] = [
  {
    id: 'feature-accounts',
    section: 'feature_accounts',
    label: 'Accounts',
    title: 'Every Google account on one grid',
    text: 'Work, client and personal calendars sit side by side, so a clash shows up before you say yes to a call.',
    points: [
      { title: 'Up to three Google accounts', text: 'Personal Gmail and Google Workspace accounts, each connected with its own Google sign-in.' },
      { title: 'Show only what you need', text: 'Choose which calendars to show from each account and pick a color for it.' },
      { title: 'A calendar of its own', text: 'Planify also has its own calendar for events you create in it.' },
    ],
    link: { to: ROUTES.GUIDE_MERGE_GOOGLE_CALENDARS, text: 'How to merge Google Calendars' },
  },
  {
    id: 'feature-notes',
    section: 'feature_notes',
    label: 'Notes',
    title: 'Notes inside the meeting they belong to',
    text: 'Open an event and write. The note stays attached, so next week you find it from the calendar.',
    points: [
      { title: 'Only you see them', text: 'Notes are saved in your Planify account and are never written into the Google event.' },
      { title: 'One note, several events', text: 'Link the same note to every meeting it matters for, or keep it on its own.' },
      { title: 'Simple formatting', text: 'Headings, bold and italic text, lists and links.' },
    ],
    link: { to: ROUTES.FEATURE_MEETING_NOTES, text: 'More about meeting notes' },
  },
  {
    id: 'feature-notifications',
    section: 'feature_notifications',
    label: 'Notifications',
    title: 'Know what changed without opening every calendar',
    text: 'Each time Planify syncs your accounts, it lists what is new on one page.',
    points: [
      { title: 'New events and invitations', text: 'See what was added to any connected account, including invitations from other people.' },
      { title: 'Cancellations stay visible', text: 'A cancelled meeting stays on the calendar, marked as cancelled, so you notice the free slot.' },
      { title: 'You choose what to see', text: 'Each kind of notification has its own switch in Settings.' },
    ],
    link: { to: ROUTES.FEATURE_CHANGE_NOTIFICATIONS, text: 'More about notifications' },
  },
]
</script>

<template>
  <section
    v-for="feature in features"
    :id="feature.id"
    :key="feature.id"
    v-bind="trackSection(feature.section)"
    class="mx-auto max-w-[1260px] scroll-mt-20 border-t border-border px-5 py-14 tablet:px-10 tablet:py-20"
  >
    <div class="grid gap-10 tablet:grid-cols-[1fr_1.2fr] tablet:gap-16">
      <div>
        <span class="text-[13px] font-semibold text-primary-deep">{{ feature.label }}</span>
        <h2 class="mt-2.5 mb-3.5 text-[28px] leading-[1.12] font-semibold tracking-[-0.035em] tablet:text-4xl">{{ feature.title }}</h2>
        <p class="text-base leading-[1.55] text-placeholder">{{ feature.text }}</p>
        <div class="mt-6 flex flex-wrap items-center gap-4 text-sm font-semibold">
          <NuxtLink
            :to="ROUTES.SIGNUP"
            v-bind="trackClick('feature_details_signup')"
            class="rounded-[9px] bg-primary-deep px-[18px] py-[11px] text-white"
          >
            Start free
          </NuxtLink>
          <NuxtLink :to="feature.link.to" v-bind="trackClick('feature_details_link')" class="text-primary-deep hover:underline">
            {{ feature.link.text }}
          </NuxtLink>
        </div>
      </div>

      <ul class="grid gap-3.5">
        <li v-for="point in feature.points" :key="point.title" class="rounded-[18px] border border-border bg-white p-5">
          <h3 class="mb-1 text-base font-semibold tracking-[-0.035em]">{{ point.title }}</h3>
          <p class="text-sm leading-[1.55] text-placeholder">{{ point.text }}</p>
        </li>
      </ul>
    </div>
  </section>
</template>
