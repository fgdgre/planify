<script setup lang="ts">
import { LandingArticle, LandingFaq, LandingPageShell, LandingRelated } from '@features/landing'
import { APP_ID, breadcrumbJsonLd, faqJsonLd, pageUrl, useMarketingSeo } from '@shared/lib/seo'
import { ROUTES } from '@shared/constants/routes'

definePageMeta({ layout: false })

const path = ROUTES.FEATURE_MEETING_NOTES
const title = 'Meeting Notes Linked to Your Google Calendar Events'
const description = 'Write notes inside the calendar event they belong to. Planify keeps meeting notes next to the meeting, across every Google account, and private to you.'

const breadcrumbs = [
  { name: 'Planify', path: ROUTES.LANDING },
  { name: 'Meeting notes', path },
]

const faqs = [
  {
    question: 'Do attendees see the notes I write in Planify?',
    answer: 'No. Notes are saved in your Planify account and are not written into the Google event, so guests and other attendees never see them.',
  },
  {
    question: 'Can I write a note that is not tied to a meeting?',
    answer: 'Yes. Notes can stand on their own, and you can link one to an event later. The Notes page filters by linked and standalone notes.',
  },
  {
    question: 'Does this need a Google Workspace account?',
    answer: 'No. Notes work the same for personal Gmail accounts and Workspace accounts, because they live in Planify rather than in Google Docs.',
  },
  {
    question: 'What formatting do notes support?',
    answer: 'Headings, bold and italic text, bulleted and numbered lists, and links.',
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
      lead="The context for a meeting usually lives somewhere else: a doc, a notes app, a chat with yourself. Planify puts the note inside the event, so the agenda, the decisions and the follow-ups are there the next time you open that meeting."
      :breadcrumbs
    >
      <h2>Notes where the meeting is</h2>
      <p class="answer">
        Open any event in Planify, from any connected Google account, and write a note in it. The note stays attached to
        that event: it shows up when you open the meeting again, and from the note you can jump back to the event. Notes are
        private to you and are never added to the Google event.
      </p>

      <h2>What you can do</h2>
      <ul>
        <li><strong>Write in the event.</strong> Add an agenda before a call, or decisions and next steps during it, with headings, lists, bold text and links.</li>
        <li><strong>Several notes per meeting.</strong> Keep the agenda and the follow-up apart if that is how you work.</li>
        <li><strong>One place for every note.</strong> The Notes page lists all your notes, with search and a filter for linked and standalone notes.</li>
        <li><strong>Link later.</strong> Write a note first and attach it to the right event when the meeting is booked.</li>
        <li><strong>Join from the same place.</strong> When an event has a Google Meet, Zoom or Teams link, the Join button sits next to its notes.</li>
      </ul>

      <h2>Why not Google's own meeting notes?</h2>
      <p>
        Google Calendar can create a meeting notes document from an event, but
        <a href="https://support.google.com/docs/answer/11324079" rel="noopener" target="_blank">only for work and school accounts</a>,
        and the document is shared with the guests. That is great for shared minutes and less great for your own prep, private
        reminders or client notes you would not send to the client. Planify notes work for any Google account and stay yours.
      </p>

      <h2>Good fits</h2>
      <h3>Client calls</h3>
      <p>Keep what each client asked for in the call itself, even when every client books you from their own Google Workspace. See how this works <NuxtLink :to="ROUTES.FOR_FREELANCERS" trailing-slash="append">for freelancers and consultants</NuxtLink>.</p>
      <h3>Recurring one-on-ones</h3>
      <p>Write the topics you want to raise next time into the upcoming event, so they are waiting for you when the meeting starts.</p>
      <h3>Interviews</h3>
      <p>Put your impressions into the interview slot right after it ends, while you still remember the details.</p>

      <LandingFaq :faqs />

      <div class="mt-14 rounded-[18px] border border-border bg-[#f6f4fc] p-6">
        <h2 class="!mt-0">Try notes on a real calendar</h2>
        <p>The demo opens a calendar with sample meetings and notes, with no sign-up. When you are ready, connect your own Google accounts.</p>
        <div class="mt-5 flex flex-wrap gap-3 text-sm">
          <NuxtLink :to="ROUTES.SIGNUP" class="rounded-[9px] bg-primary-deep px-4 py-2.5 font-semibold !text-white !no-underline">Start free</NuxtLink>
          <a href="/#demo" class="rounded-[9px] border border-border bg-white px-4 py-2.5 font-semibold !text-foreground !no-underline">Watch the demo</a>
        </div>
      </div>
    </LandingArticle>

    <LandingRelated :current="path" />
  </LandingPageShell>
</template>
