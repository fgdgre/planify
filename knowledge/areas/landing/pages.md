---
kind: feature
state: draft
title: The public pages
words: [landing, home page, marketing, website, faq, comparison, competitors, google calendar vs planify, pricing table, guide]
covers: [app/pages/index.vue, app/pages/guides/**, app/pages/features/**, app/pages/for/**, app/features/landing/**, app/pages/privacy-policy.vue, app/pages/terms-of-service.vue]
relates: [platform.feedback, platform.demo, landing.search-engines, product.people]
sources: [61, 71, 102]
---

The home page shows the promise first and then the real app at work. After that come only things the tour does not show: finding free time, reminders and the assistant. It ends with privacy, who Planify fits and does not fit, questions, and a section where visitors can leave an idea or open the code. The comparison with other calendars is in the guide about merging calendars. Four more pages go deeper: meeting notes, change notifications, freelancers, and how to merge Google calendars.

## Rules for the texts

- Only what works today is described as working. Plans are marked as plans or not shown.
- No invented numbers of users and no made-up praise.
- Facts about other products are read on their own pages, with the date. They change, so they need a new look from time to time.
- When a feature changes, the home page, the questions, `llms.txt` and the privacy policy change with it.

## Rules for motion

Motion is an extra and never a condition for reading. Somebody who switched on "reduce motion" sees every text at once and nothing moves. The ready-made page can't know this setting, so the browser applies it after the page has loaded (`useCalmMotion`). An earlier version decided too early, and most texts stayed invisible for these people.

The page keeps room for text before the font arrives, and moving things never push others away, so nothing jumps.

## Why there is a tour

A click on "Try it" is a step many visitors never take. With the tour they see the app work while they scroll. It used to have seven steps and took half of the page. Now it has four and a last one where the app belongs to the visitor. "Skip the tour" is always on the screen, and a click into the app stops the tour.

On a phone the app starts only when the section comes into view, because it is about 700 KB.

## What we count

How far people get in the tour, who skips it, who takes over the app and who signs up afterwards. No personal data is part of it.
