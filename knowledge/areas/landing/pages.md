---
kind: feature
state: draft
title: The public pages
words: [landing, home page, marketing, website, faq, comparison, competitors, google calendar vs planify, pricing table, guide]
covers: [app/pages/index.vue, app/pages/guides/**, app/pages/features/**, app/pages/for/**, app/features/landing/**, app/pages/privacy-policy.vue, app/pages/terms-of-service.vue]
relates: [platform.demo, landing.search-engines, product.people]
sources: [61, 71, 102]
---

The home page explains the problem, shows the real app in a demo, compares Planify with other calendars and answers questions. Four more pages go deeper: meeting notes, change notifications, freelancers, and how to merge Google calendars.

## Rules for the texts

- Only what works today is described as working. Plans are marked as plans or not shown.
- No invented numbers of users and no made-up praise.
- Facts about other products are read on their own pages, with the date. They change, so they need a new look from time to time.
- When a feature changes, the home page, the questions, `llms.txt` and the privacy policy change with it.

## Rules for motion

Motion is an extra and never a condition for reading. Somebody who switched on "reduce motion" sees every text at once and nothing moves. The ready-made page can't know this setting, so the browser applies it after the page has loaded (`useCalmMotion`). An earlier version decided too early, and most texts stayed invisible for these people.

The headline keeps its height while its word changes. The page keeps room for text before the font arrives, so nothing jumps.
