<script setup lang="ts">
import { ROUTES } from '@shared/constants/routes'
import { trackClick, trackSection } from '@shared/lib/analytics'

const products = ['Planify', 'Google Calendar', 'Notion Calendar']

const rows = [
  {
    label: 'Best at',
    values: [
      'Keeping several Google accounts, your notes and every change in one place',
      'Running the calendar of one Google account and sharing it with people',
      'Planning next to your Notion pages and databases',
    ],
  },
  {
    label: 'Meeting notes',
    values: [
      'Private notes inside the event. One note can belong to several events.',
      'A Google Doc attached to the event and shared with its guests. Needs a work or school account.',
      'Notion pages attached to the event, private until you share them',
    ],
  },
  {
    label: 'News about changes',
    values: [
      'One feed of new events, invitations and cancellations from all accounts',
      'Emails that you set up for each calendar',
      'Notifications about new and updated invitations',
    ],
  },
  {
    label: 'Reminders',
    values: [
      'In Telegram, up to three times before an event, with the meeting link and your notes',
      'On your device or by email',
      'On your device or in the browser',
    ],
  },
  {
    label: 'Your own AI assistant',
    values: [
      'Paste one address, sign in, and ask about all your accounts and notes together',
      'Possible after a setup in Google Cloud',
      'Possible through the Notion connector',
    ],
  },
]

const goodFit = [
  'You have two or three Google accounts and nobody is going to share a calendar with you.',
  'You want your notes next to the meeting, and private.',
  'You want reminders and news in the chat you already read.',
]
</script>

<template>
  <section id="compare" v-bind="trackSection('comparison')" class="mx-auto max-w-[1260px] scroll-mt-20 border-t border-border px-5 py-16 tablet:px-10 tablet:py-[120px]">
    <div class="mx-auto max-w-[680px] text-center">
      <span class="text-[13px] font-semibold text-primary-deep">Compare</span>
      <h2 class="mt-2.5 mb-3.5 text-3xl leading-[1.08] font-semibold tracking-[-0.035em] tablet:text-5xl">Planify next to other calendars</h2>
      <p class="text-base leading-[1.55] text-placeholder">All three are good calendars. Here is what each one does best.</p>
    </div>

    <div class="mt-12 overflow-x-auto rounded-[18px] border border-border">
      <table class="w-full border-collapse text-left text-sm max-tablet:block">
        <thead class="max-tablet:hidden">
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
        <tbody class="max-tablet:block">
          <tr v-for="row in rows" :key="row.label" class="border-t border-border align-top max-tablet:block max-tablet:first:border-t-0">
            <th scope="row" class="p-4 font-semibold max-tablet:block max-tablet:pb-2 max-tablet:text-base">{{ row.label }}</th>
            <td
              v-for="(value, index) in row.values"
              :key="products[index]"
              class="p-4 leading-[1.5] max-tablet:block max-tablet:py-3"
              :class="index === 0 ? 'bg-primary-soft font-medium text-foreground' : 'text-placeholder'"
            >
              <span class="mb-0.5 block text-[13px] font-semibold tablet:hidden" :class="index === 0 ? 'text-primary-deep' : 'text-foreground'">{{ products[index] }}</span>
              {{ value }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="mt-3 text-[13px] text-placeholder">Checked on the help pages of Google and Notion on 23 December 2026.</p>

    <div class="mt-10 rounded-[18px] bg-primary-soft p-6">
      <h3 class="text-lg font-semibold tracking-[-0.035em]">Planify is a good fit when</h3>
      <ul class="mt-3 grid list-disc gap-2 pl-5 text-sm leading-[1.55] tablet:grid-cols-3 tablet:gap-10">
        <li v-for="item in goodFit" :key="item">{{ item }}</li>
      </ul>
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
