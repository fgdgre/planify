<script setup lang="ts">
import {
  landingEffects,
  LandingNav,
  LandingHero,
  LandingPain,
  LandingDemo,
  LandingFeatureCards,
  LandingStrengths,
  LandingSecurity,
  LandingComparison,
  LandingComingSoon,
  LandingSteps,
  LandingFooter,
  LandingFaq,
} from '@features/landing'
import { APP_ID, ORGANIZATION_ID, SITE_NAME, SITE_URL, WEBSITE_ID, absoluteUrl, faqJsonLd, useMarketingSeo } from '@shared/lib/seo'
import { ROUTES } from '@shared/constants/routes'

definePageMeta({ layout: false })

const description = 'See events from every Google account (client, work and personal) on one calendar. Write notes inside meetings and get one feed of what changed. Free.'

const faqs = [
  {
    question: 'What is Planify?',
    answer: 'Planify is a web calendar that shows events from several Google accounts on one grid. You can write notes inside any event, and a Notifications page lists new invites, cancellations and other changes across every connected account.',
  },
  {
    question: 'Is Planify free?',
    answer: 'Yes. Planify is free to use and there is no paid plan.',
  },
  {
    question: 'How is this different from sharing calendars in Google Calendar?',
    answer: 'Sharing needs the owner of every calendar, and sometimes a Google Workspace admin, to allow it, and it only gives you the events. Planify connects each Google account through its own Google sign-in, so nobody else has to change a setting, and it adds meeting notes and change notifications on top.',
  },
  {
    question: 'Can other people see my notes?',
    answer: 'No. Notes are stored in your Planify account and are not added to the Google event, so guests and other attendees never see them.',
  },
  {
    question: 'How does Planify protect my Google Calendar data?',
    answer: 'Every table in the database has access rules that limit a signed-in account to its own events, notes and settings. The access keys Google gives Planify stay on the server and are never sent to your browser. Planify shows no ads, sets no tracking cookies and does not sell your data. If you remove a Google account in Settings, its events and stored access keys are deleted.',
  },
  {
    question: 'Can Planify remind me before a meeting?',
    answer: 'Yes, in Telegram. Connect your Telegram chat in Settings and choose up to three times, from 5 minutes to 1 hour before an event. The message shows the title and time and, if you want, the place, the meeting link and your notes.',
  },
  {
    question: 'Can I connect Claude or another AI assistant?',
    answer: 'Yes, if the assistant supports MCP. Copy the server address from Settings, add it to your assistant, sign in and allow access. It can then answer questions about your events and notes from every connected account. If you allow changes, it can also add and edit notes and Planify events, and you can restore what it changed. You can disconnect it in Settings at any time.',
  },
  {
    question: 'Which calendars does Planify support?',
    answer: 'Google Calendar: personal Gmail accounts and Google Workspace accounts whose organization allows third-party apps. Planify also has its own calendar for events you create in it. Outlook and iCloud are not supported yet.',
  },
  {
    question: 'Does Planify work on my phone?',
    answer: 'Yes, in the browser. Planify is a web app that adapts to small screens, so there is nothing to install.',
  },
]

useMarketingSeo({
  title: 'Planify: All Your Google Calendars in One View, With Notes',
  description,
  path: ROUTES.LANDING,
  jsonLd: [
    {
      '@type': 'Organization',
      '@id': ORGANIZATION_ID,
      name: SITE_NAME,
      url: SITE_URL,
      logo: absoluteUrl('/logo-512.png'),
    },
    {
      '@type': 'WebSite',
      '@id': WEBSITE_ID,
      name: SITE_NAME,
      url: SITE_URL,
      inLanguage: 'en',
      publisher: { '@id': ORGANIZATION_ID },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': APP_ID,
      name: SITE_NAME,
      url: SITE_URL,
      description,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      image: absoluteUrl('/og/planify-og.png'),
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      featureList: [
        'Events from several Google accounts on one calendar',
        'A color for each account',
        'Notes written inside calendar events',
        'Notifications for new events, invitations and cancellations',
        'Reminders in Telegram before events start',
        'A connection for AI assistants that support MCP',
        'Join buttons for Google Meet, Zoom and Teams links',
      ],
      publisher: { '@id': ORGANIZATION_ID },
    },
    faqJsonLd(faqs),
  ],
})
</script>

<template>
  <div class="landing font-['Inter','Inter_fallback',sans-serif] bg-white text-foreground">
    <LandingNav />
    <main>
      <LandingHero />
      <LandingPain />
      <LandingDemo v-if="landingEffects.demo" />
      <LandingFeatureCards v-else />
      <LandingStrengths />
      <LandingComparison />
      <LandingSecurity />
      <LandingComingSoon v-if="landingEffects.comingSoon" />
      <LandingSteps />
      <div id="faq" class="mx-auto max-w-[760px] scroll-mt-20 px-5 pb-16 tablet:px-10 tablet:pb-24">
        <LandingFaq :faqs title="Frequently asked questions" />
      </div>
    </main>
    <LandingFooter />
  </div>
</template>
