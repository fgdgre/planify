<script setup lang="ts">
import { LandingArticle, LandingComparison, LandingFaq, LandingPageShell, LandingRelated } from '@features/landing'
import { ORGANIZATION_ID, absoluteUrl, breadcrumbJsonLd, faqJsonLd, pageUrl, useMarketingSeo } from '@shared/lib/seo'
import { ROUTES } from '@shared/constants/routes'

definePageMeta({ layout: false })

const path = ROUTES.GUIDE_MERGE_GOOGLE_CALENDARS
const title = 'How to Merge Multiple Google Calendars Into One View'
const description = 'Google Calendar has no merge button. Here is every way to see several Google accounts in one place, and what each one costs you.'
const updated = '2026-12-12'

const breadcrumbs = [
  { name: 'Planify', path: ROUTES.LANDING },
  { name: 'Merge Google Calendars', path },
]

const faqs = [
  {
    question: 'Can I permanently merge two Google Calendars into one?',
    answer: 'Only by copying. Export the calendar from one account as an .ics file and import it into the other. The events become a one-time copy: anything added or changed later in the original calendar does not follow.',
  },
  {
    question: 'Does sharing a calendar show the event details?',
    answer: 'It depends on the permission the owner picks. "See only free/busy" shows blocks of busy time without titles, "See all event details" shows everything, and the two "make changes" levels also let you edit.',
  },
  {
    question: 'How often does a calendar added by URL update?',
    answer: 'Google refreshes calendars added from an iCal URL on its own schedule and does not let you force it. Expect changes to take hours to appear, so this method is a poor fit for calendars that change during the day.',
  },
  {
    question: 'Can I see my work calendar on my personal account if my company blocks sharing?',
    answer: 'Not through Google Calendar sharing: Google Workspace admins can limit sharing outside the organization. A calendar app that signs in to each account separately, such as Planify, does not need the calendar to be shared, as long as the organization allows third-party apps.',
  },
]

useMarketingSeo({
  title,
  description,
  path,
  type: 'article',
  jsonLd: [
    {
      '@type': 'Article',
      headline: title,
      description,
      datePublished: updated,
      dateModified: updated,
      mainEntityOfPage: pageUrl(path),
      image: absoluteUrl('/og/planify-og.png'),
      author: { '@id': ORGANIZATION_ID },
      publisher: { '@id': ORGANIZATION_ID },
    },
    breadcrumbJsonLd(breadcrumbs),
    faqJsonLd(faqs),
  ],
})
</script>

<template>
  <LandingPageShell>
    <LandingArticle
      eyebrow="Guide"
      :title="title"
      lead="Google Calendar can show many calendars at once, but only calendars your signed-in account can reach. When your events live in two, three or five different Google accounts, you have to bring them together yourself. Here is every way to do it."
      :breadcrumbs
      :updated="updated"
    >
      <h2>The short answer</h2>
      <p class="answer">
        Google Calendar has no button that merges calendars from different accounts. You can <strong>share</strong> each
        calendar with one main account (stays in sync, but every owner must allow it), <strong>subscribe</strong> by secret
        iCal address (read-only and slow to update), or <strong>export and import</strong> an .ics file (a one-time copy).
        If you want every account live on one grid without asking anyone to share, use a calendar app that signs in to each
        account, such as <NuxtLink :to="ROUTES.LANDING" trailing-slash="append">Planify</NuxtLink>.
      </p>

      <h2>Why Google Calendar cannot just merge accounts</h2>
      <p>
        Each Google account keeps its own calendars, and Google Calendar shows you the calendars of the account you are
        signed in to, plus the ones other people shared with it. Switching accounts in the top-right corner swaps the whole
        calendar, so you never see a client's Workspace calendar and your personal one side by side unless one of them is
        connected to the other.
      </p>

      <h2>Option 1: Share each calendar with your main account</h2>
      <p>Best when you own all the accounts and nobody restricts sharing.</p>
      <ol>
        <li>Sign in to the account that owns the calendar and open Google Calendar on the web.</li>
        <li>Open <strong>Settings</strong> (the gear icon), then pick the calendar under <strong>Settings for my calendars</strong>.</li>
        <li>In <strong>Share with specific people or groups</strong>, add the email of your main account.</li>
        <li>Choose the permission: <strong>See all event details</strong> if you want titles and locations.</li>
        <li>Accept the invitation email in your main account. The calendar appears under <strong>Other calendars</strong>.</li>
      </ol>
      <p>
        <strong>The catch:</strong> you need access to every account, and Google Workspace admins can block or limit sharing
        outside the organization. Clients rarely change that setting for one contractor.
      </p>

      <h2>Option 2: Subscribe with the secret iCal address</h2>
      <p>Works when sharing is blocked but the account still lets you see its private address.</p>
      <ol>
        <li>In the source account, open <strong>Settings</strong>, pick the calendar, and scroll to <strong>Integrate calendar</strong>.</li>
        <li>Copy <strong>Secret address in iCal format</strong>.</li>
        <li>In your main account, click <strong>+</strong> next to <strong>Other calendars</strong> and choose <strong>From URL</strong>.</li>
        <li>Paste the address and click <strong>Add calendar</strong>.</li>
      </ol>
      <p>
        <strong>The catch:</strong> the subscribed calendar is read-only, Google refreshes it on its own schedule (changes can
        take hours), and anyone who gets the secret address can read the calendar. Workspace admins can also hide this option.
      </p>

      <h2>Option 3: Export and import an .ics file</h2>
      <p>Right for moving old events into one account for good, for example before closing an account.</p>
      <ol>
        <li>In the source account, open <strong>Settings</strong> and choose <strong>Import &amp; export</strong>, then <strong>Export</strong>. You get a zip file with one .ics file per calendar.</li>
        <li>Unzip it, sign in to the destination account, and open <strong>Settings</strong>, then <strong>Import &amp; export</strong>.</li>
        <li>Under <strong>Import</strong>, select the .ics file and the calendar to add the events to.</li>
      </ol>
      <p>
        <strong>The catch:</strong> this is a copy, not a link. New events and changes in the old account never arrive, and
        importing the same file twice can create duplicates.
      </p>

      <h2>Option 4: Android work profile</h2>
      <p>
        On Android 11 or later with a work profile, the work Calendar app can show your personal calendars next to work
        ones without sharing anything. Your Workspace admin has to allow it, and it only works on that phone, not on the
        web or other devices.
      </p>

      <h2>Option 5: A calendar app that connects every account</h2>
      <p>
        Apps built for several accounts sign in to each Google account with its own Google sign-in and draw all the events
        on one grid. Nothing is shared or copied between the accounts, so no calendar owner or admin has to change a setting
        (as long as the organization allows third-party apps).
      </p>
      <p>
        <NuxtLink :to="ROUTES.LANDING" trailing-slash="append">Planify</NuxtLink> works this way. You connect each Google account, give it a color,
        and see client, work and personal events together. On top of the merged view you can write
        <NuxtLink :to="ROUTES.FEATURE_MEETING_NOTES" trailing-slash="append">notes inside each meeting</NuxtLink> and follow
        <NuxtLink :to="ROUTES.FEATURE_CHANGE_NOTIFICATIONS" trailing-slash="append">one feed of new events, invitations and cancellations</NuxtLink>
        from every account. It is free and runs in the browser.
      </p>

      <h2>Which method should you use?</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Method</th>
            <th scope="col">Stays in sync</th>
            <th scope="col">Needs the owner or admin to allow it</th>
            <th scope="col">Best for</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>Share with main account</td><td>Yes</td><td>Yes</td><td>Accounts you own, no admin limits</td></tr>
          <tr><td>Secret iCal address</td><td>Slowly, read-only</td><td>Sometimes</td><td>A calendar that rarely changes</td></tr>
          <tr><td>Export and import</td><td>No</td><td>No</td><td>Moving old events for good</td></tr>
          <tr><td>Android work profile</td><td>Yes</td><td>Yes</td><td>Work and personal on one phone</td></tr>
          <tr><td>Multi-account app (Planify)</td><td>Yes</td><td>Only third-party app access</td><td>Several client or work accounts every day</td></tr>
        </tbody>
      </table>

      <LandingFaq :faqs />

      <div class="mt-14 rounded-[18px] border border-border bg-[#f6f4fc] p-6">
        <h2 class="!mt-0">See every account on one grid</h2>
        <p>Connect your Google accounts and see all of your events together in about a minute. You can also try the demo first, with no sign-up.</p>
        <div class="mt-5 flex flex-wrap gap-3 text-sm">
          <NuxtLink :to="ROUTES.SIGNUP" class="rounded-[9px] bg-primary-deep px-4 py-2.5 font-semibold !text-white !no-underline">Start free</NuxtLink>
          <a href="/#demo" class="rounded-[9px] border border-border bg-white px-4 py-2.5 font-semibold !text-foreground !no-underline">Watch the demo</a>
        </div>
      </div>
    </LandingArticle>

    <LandingComparison />

    <LandingRelated :current="path" />
  </LandingPageShell>
</template>
