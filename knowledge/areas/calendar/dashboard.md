---
kind: feature
state: draft
title: The home page of the app
words: [start page, overview, today, statistics, chart, week, first screen after login]
covers: [app/widgets/dashboard/**, app/pages/app/index.vue, app/entities/charts/**, app/widgets/app-sidebar/**, app/entities/sidebar/**]
relates: [calendar.page, notifications.feed, notes.links]
sources: [49, 58]
---

The first page after signing in. It answers "what is today about?" without opening the calendar.

## What it shows

- How many events each day of this week has
- Events this week, connected accounts, what is still ahead today and unread notifications
- The newest notifications
- The events of today, also those that began earlier and still run, with a button to join a call that is not over yet
- The notes linked to them

## The menu at the side

It leads to the calendar, notes, notifications and settings and shows how many notifications are new. On a phone it opens from a button at the top.
