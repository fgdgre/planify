<script setup lang="ts">
import { ROUTES } from '@shared/constants/routes'
import { trackClick, trackSection } from '@shared/lib/analytics'

const products = ['Planify', 'Google Calendar', 'Notion Calendar', 'Reclaim.ai', 'OneCal', 'Morgen']

const rows = [
  {
    label: 'Made for',
    values: [
      'Several Google accounts on one calendar, with notes',
      'The calendar of one Google account',
      'A calendar that links events to Notion pages',
      'AI scheduling for work',
      'Syncing calendars to avoid scheduling conflicts',
      'Daily plans made by AI',
    ],
  },
  {
    label: 'Price',
    values: [
      'Free. There is no paid plan.',
      'Free with a Google account',
      'Free to use',
      'Free Lite plan. Starter is $10 per seat a month, billed yearly.',
      'No free plan, 14-day trial. Starter is $5 per user a month, billed yearly.',
      'No free plan, 14-day trial. $15 a month, billed yearly.',
    ],
  },
  {
    label: 'Calendars in one view',
    values: [
      'Up to 3 Google accounts, plus a calendar of its own',
      'On the web, another account shows only after its calendar is shared with you',
      'Several Google accounts',
      '2 connected calendars on the free plan',
      '2 calendars on Starter',
      'Google, Outlook, Apple, Fastmail and more',
    ],
  },
]

const goodFit = [
  'You have two or three Google accounts and nobody is going to share a calendar with you.',
  'You want your notes next to the meeting, and private.',
  'You do not want to pay for a calendar.',
]

const otherFit = [
  'You need Outlook or iCloud calendars. Planify works with Google Calendar only.',
  'You want AI to plan your day for you. Planify does not do that yet.',
  'You want a desktop or mobile app. Planify runs in the browser.',
]
</script>

<template>
  <section id="compare" v-bind="trackSection('comparison')" class="mx-auto max-w-[1260px] scroll-mt-20 border-t border-border px-5 py-16 tablet:px-10 tablet:py-[120px]">
    <div class="mx-auto max-w-[680px] text-center">
      <span class="text-[13px] font-semibold text-primary-deep">Compare</span>
      <h2 class="mt-2.5 mb-3.5 text-3xl leading-[1.08] font-semibold tracking-[-0.035em] tablet:text-5xl">Planify next to other calendars</h2>
      <p class="text-base leading-[1.55] text-placeholder">An honest look, so you can pick the right tool even when it is not ours.</p>
    </div>

    <div class="mt-12 overflow-x-auto rounded-[18px] border border-border">
      <table class="w-full min-w-[980px] border-collapse text-left text-sm">
        <thead>
          <tr class="bg-zinc-50">
            <th scope="col" class="w-[150px] p-4 font-semibold text-placeholder">&nbsp;</th>
            <th
              v-for="(product, index) in products"
              :key="product"
              scope="col"
              class="p-4 font-semibold"
              :class="index === 0 ? 'bg-primary-soft text-primary-deep' : ''"
            >
              {{ product }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.label" class="border-t border-border align-top">
            <th scope="row" class="p-4 font-semibold">{{ row.label }}</th>
            <td
              v-for="(value, index) in row.values"
              :key="products[index]"
              class="p-4 leading-[1.5]"
              :class="index === 0 ? 'bg-primary-soft font-medium text-foreground' : 'text-placeholder'"
            >
              {{ value }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="mt-3 text-[13px] text-placeholder">Checked on each product's own website on 15 December 2026. Prices are in US dollars and can change.</p>

    <div class="mt-10 grid gap-[18px] tablet:grid-cols-2">
      <div class="rounded-[18px] bg-primary-soft p-6">
        <h3 class="text-lg font-semibold tracking-[-0.035em]">Planify is a good fit when</h3>
        <ul class="mt-3 list-disc space-y-2 pl-5 text-sm leading-[1.55]">
          <li v-for="item in goodFit" :key="item">{{ item }}</li>
        </ul>
      </div>
      <div class="rounded-[18px] border border-border bg-white p-6">
        <h3 class="text-lg font-semibold tracking-[-0.035em]">Another tool fits better when</h3>
        <ul class="mt-3 list-disc space-y-2 pl-5 text-sm leading-[1.55] text-placeholder">
          <li v-for="item in otherFit" :key="item">{{ item }}</li>
        </ul>
      </div>
    </div>

    <div class="mt-10 text-center">
      <NuxtLink
        :to="ROUTES.SIGNUP"
        v-bind="trackClick('comparison_signup')"
        class="inline-block rounded-[9px] bg-primary-deep px-[18px] py-[11px] text-sm font-semibold text-white shadow-[0_8px_24px_-10px_var(--primary-deep)]"
      >
        Try Planify free
      </NuxtLink>
    </div>
  </section>
</template>
