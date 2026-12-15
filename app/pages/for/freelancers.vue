<script setup lang="ts">
import { LandingArticle, LandingFaq, LandingPageShell, LandingRelated } from '@features/landing'
import { APP_ID, breadcrumbJsonLd, faqJsonLd, pageUrl, useMarketingSeo } from '@shared/lib/seo'
import { ROUTES } from '@shared/constants/routes'

definePageMeta({ layout: false })

const path = ROUTES.FOR_FREELANCERS
const title = 'Calendar for Freelancers With Several Client Google Accounts'
const description = 'Every client gave you a Google Workspace account? See all of them, plus your personal calendar, on one grid. No calendar sharing needed. Free.'

const breadcrumbs = [
  { name: 'Planify', path: ROUTES.LANDING },
  { name: 'For freelancers and consultants', path },
]

const faqs = [
  {
    question: 'Do my clients see each other\'s meetings?',
    answer: 'No. Planify only reads each account and shows the events to you. Nothing from one client\'s calendar is shared with another account.',
  },
  {
    question: 'Do I need my clients to share their calendars with me?',
    answer: 'No. You connect each client account by signing in to it with Google, the same way you sign in to their Gmail. A client\'s Workspace can still block third-party apps, in which case Planify cannot connect to that account.',
  },
  {
    question: 'Can I tell which client a meeting belongs to?',
    answer: 'Yes. Each connected account gets its own color, and you can hide an account when you want to focus on one client.',
  },
  {
    question: 'Does Planify book meetings for me?',
    answer: 'No, Planify is not a booking page tool. It shows and organizes the meetings that are already in your calendars, with notes and change notifications.',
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
      audience: { '@type': 'Audience', audienceType: 'Freelancers, consultants and contractors' },
    },
    breadcrumbJsonLd(breadcrumbs),
    faqJsonLd(faqs),
  ],
})
</script>

<template>
  <LandingPageShell>
    <LandingArticle
      eyebrow="For freelancers and consultants"
      :title="title"
      lead="When you work with several clients, each one often adds you to their Google Workspace. Your week ends up split across four calendars in four browser profiles, and the only way to see it whole is to flip between them."
      :breadcrumbs
    >
      <h2>The problem with one account per client</h2>
      <ul>
        <li><strong>Double booking.</strong> Client A books a call in their calendar, unaware that client B already has you at that time in theirs.</li>
        <li><strong>Sharing is blocked.</strong> Many companies stop employees and contractors from sharing calendars outside the organization, so you cannot simply forward each calendar to your personal account.</li>
        <li><strong>Context gets lost.</strong> What a client asked for last week sits in some doc, not in the next call with them.</li>
        <li><strong>Changes slip by.</strong> A cancelled meeting notice goes to an inbox you check once a day.</li>
      </ul>

      <h2>How Planify fixes it</h2>
      <p class="answer">
        Connect each client's Google account and your personal one to Planify. All of the events appear on one week grid,
        colored by account, so overlaps are obvious before you accept another call. Notes live inside each meeting, and one
        Notifications page tells you about new invites and cancellations from every client.
      </p>

      <h3>Every client on one grid</h3>
      <p>
        You sign in to each account with Google once. Nobody at the client has to share a calendar or change a setting, and
        their events are only visible to you. Hide an account when you want a single client's view.
      </p>

      <h3>Notes per client meeting</h3>
      <p>
        Write the agenda before the call and the follow-ups after it, inside the event. Next time you open that client's
        meeting, the context is there. Read more about <NuxtLink :to="ROUTES.FEATURE_MEETING_NOTES" trailing-slash="append">meeting notes in Planify</NuxtLink>.
      </p>

      <h3>One list of what changed</h3>
      <p>
        Invites and cancellations from all clients land in one feed with an unread count, instead of five inboxes. See
        <NuxtLink :to="ROUTES.FEATURE_CHANGE_NOTIFICATIONS" trailing-slash="append">change notifications</NuxtLink>.
      </p>

      <h3>Join from the event</h3>
      <p>Clients use Google Meet, Zoom or Teams. When the link is in the event, Planify shows a Join button for it.</p>

      <h2>Set up in about a minute</h2>
      <ol>
        <li>Create a free Planify account.</li>
        <li>Connect your Google accounts: personal first, then each client account.</li>
        <li>Pick a color per account and choose which calendars to show.</li>
      </ol>
      <p>
        Prefer to do it with Google's own tools? Our guide on
        <NuxtLink :to="ROUTES.GUIDE_MERGE_GOOGLE_CALENDARS" trailing-slash="append">how to merge Google Calendars</NuxtLink> walks through sharing,
        subscribing and importing, and where each one stops working.
      </p>

      <LandingFaq :faqs />

      <div class="mt-14 rounded-[18px] border border-border bg-[#f6f4fc] p-6">
        <h2 class="!mt-0">Stop flipping between client accounts</h2>
        <p>Watch the demo with sample client calendars, or connect your own accounts now. Planify is free.</p>
        <div class="mt-5 flex flex-wrap gap-3 text-sm">
          <NuxtLink :to="ROUTES.SIGNUP" class="rounded-[9px] bg-primary-deep px-4 py-2.5 font-semibold !text-white !no-underline">Start free</NuxtLink>
          <a href="/#demo" class="rounded-[9px] border border-border bg-white px-4 py-2.5 font-semibold !text-foreground !no-underline">Watch the demo</a>
        </div>
      </div>
    </LandingArticle>

    <LandingRelated :current="path" />
  </LandingPageShell>
</template>
