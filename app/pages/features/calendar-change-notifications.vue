<script setup lang="ts">
import { LandingArticle, LandingFaq, LandingPageShell, LandingRelated } from '@features/landing'
import { APP_ID, breadcrumbJsonLd, faqJsonLd, pageUrl, useMarketingSeo } from '@shared/lib/seo'
import { ROUTES } from '@shared/constants/routes'

definePageMeta({ layout: false })

const path = ROUTES.FEATURE_CHANGE_NOTIFICATIONS
const title = 'Calendar Change Notifications for All Your Google Accounts'
const description = 'One feed of new events, invitations and cancelled meetings from every connected Google account, one click away from the event and its notes.'

const breadcrumbs = [
  { name: 'Planify', path: ROUTES.LANDING },
  { name: 'Change notifications', path },
]

const kinds = [
  { name: 'New events', text: 'Events that appear in any of your calendars, including ones you create in Planify.' },
  { name: 'Invitations', text: 'Google events that someone else organized and invited you to.' },
  { name: 'Cancelled events', text: 'Google events their organizer removed. The meeting stays on your calendar, marked as cancelled, so you notice the free slot.' },
  { name: 'Deleted events', text: 'Events deleted in Planify.' },
  { name: 'Accounts', text: 'A Google account connected to or disconnected from Planify.' },
  { name: 'Settings', text: 'Colors and other preferences saved.' },
]

const faqs = [
  {
    question: 'Do I get emails or push notifications?',
    answer: 'There are no emails, but you can get them in Telegram and as notifications in your browser on a computer. Turn them on in Settings and choose which kinds of changes to send there, next to reminders before events. Inside Planify there is an unread badge in the sidebar, the latest three on the dashboard, and the full list on the Notifications page.',
  },
  {
    question: 'Can I turn off the kinds I do not care about?',
    answer: 'Yes. In Settings, each kind of notification has its own switch.',
  },
  {
    question: 'When do changes from Google show up?',
    answer: 'When Planify syncs your accounts: on opening the calendar, after a few minutes of use, or right away with the Sync events button.',
  },
  {
    question: 'What is the Log tab?',
    answer: 'A history of what you did yourself in Planify, such as creating or editing an event or writing a note, so you can retrace your own changes.',
  },
]

useMarketingSeo({
  title,
  description,
  path,
  jsonLd: [
    {
      '@type': 'WebPage',
      name: title,
      description,
      url: pageUrl(path),
      about: { '@id': APP_ID },
    },
    breadcrumbJsonLd(breadcrumbs),
    faqJsonLd(faqs),
  ],
})
</script>

<template>
  <LandingPageShell>
    <LandingArticle
      eyebrow="Feature"
      :title="title"
      lead="When your meetings come from several Google accounts, a cancelled call or a new invite is easy to miss: each account sends its own email, to its own inbox. Planify collects those changes into one list."
      :breadcrumbs
    >
      <h2>Know what changed while you were away</h2>
      <p class="answer">
        Planify watches every Google account you connect. New events, invitations and cancelled meetings land in one
        Notifications page with an unread count. Click one and the event opens, with its notes, so you can decide what to do
        right away.
      </p>

      <h2>What Planify tells you about</h2>
      <table>
        <thead>
          <tr><th scope="col">Notification</th><th scope="col">When it appears</th></tr>
        </thead>
        <tbody>
          <tr v-for="kind in kinds" :key="kind.name"><td><strong>{{ kind.name }}</strong></td><td>{{ kind.text }}</td></tr>
        </tbody>
      </table>

      <h2>Built for several accounts</h2>
      <ul>
        <li><strong>One unread count</strong> for every account, in the sidebar and on the dashboard.</li>
        <li><strong>Who and where.</strong> Each notification shows the organizer, the start time and the location or meeting link.</li>
        <li><strong>Straight to the event.</strong> Opening a notification opens the event, where your <NuxtLink :to="ROUTES.FEATURE_MEETING_NOTES" trailing-slash="append">meeting notes</NuxtLink> are.</li>
        <li><strong>Search and read all.</strong> Search old notifications, or mark everything as read in one click.</li>
        <li><strong>Your own history.</strong> The Log tab lists what you changed yourself, separate from what others changed.</li>
      </ul>

      <h2>Why this matters</h2>
      <p>
        Google Calendar emails you about changes in each account separately, and many people filter or ignore those emails.
        If you <NuxtLink :to="ROUTES.GUIDE_MERGE_GOOGLE_CALENDARS" trailing-slash="append">combine several Google Calendars</NuxtLink> into one view,
        you also want one place that says what moved. That is especially true when clients book you from their own Workspace
        accounts, as many <NuxtLink :to="ROUTES.FOR_FREELANCERS" trailing-slash="append">freelancers and consultants</NuxtLink> know.
      </p>

      <LandingFaq :faqs />

      <div class="mt-14 rounded-[18px] border border-border bg-[#f6f4fc] p-6">
        <h2 class="!mt-0">See it with sample data</h2>
        <p>The demo has a Notifications page with invites and a cancelled class. Open one and see where it takes you.</p>
        <div class="mt-5 flex flex-wrap gap-3 text-sm">
          <NuxtLink :to="ROUTES.SIGNUP" class="rounded-[9px] bg-primary-deep px-4 py-2.5 font-semibold !text-white !no-underline">Start free</NuxtLink>
          <a href="/#demo" class="rounded-[9px] border border-border bg-white px-4 py-2.5 font-semibold !text-foreground !no-underline">Watch the demo</a>
        </div>
      </div>
    </LandingArticle>

    <LandingRelated :current="path" />
  </LandingPageShell>
</template>
