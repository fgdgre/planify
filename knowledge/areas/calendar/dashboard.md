---
kind: feature
state: draft
title: The home page of the app
words: [start page, overview, today, next meeting, conflict, overlap, free time, week, first screen after login]
covers: [app/widgets/dashboard/**, app/pages/app/index.vue, app/entities/calendar/helpers/day-plan.ts, app/widgets/app-sidebar/**, app/entities/sidebar/**]
relates: [calendar.page, notifications.feed, notes.links]
sources: [49, 58]
---

The first page after signing in. It answers "what is next, and did anything change?" without opening the calendar.

## What it shows

From top to bottom:

- **The date**, how many events are left and from when the rest of the day is free
- **Next:** the running or following event with a countdown, the first line of its note and a button to join the call. The following event takes over ten minutes before it starts. When today is over, it is the first event of the coming days.
- **Today:** all events of the day with their account, their notes and a line for the current time. Free time ahead is named with its length, and one click plans an event in it.
- **What changed:** the newest notifications, and accounts that must be connected again. Reminders are left out, because the day itself is already on the page.
- **This week:** one small bar for each event. A click opens that day in the calendar.

A person without a Google account sees "Connect Google Calendar" at the top. Calendars hidden in the calendar are hidden here too, and the page says how many.

## Conflicts and open invitations

An event that begins before an earlier one ends shows how many minutes overlap. Declined, cancelled and all-day events do not count.

One meeting in two connected accounts is shown once, with both accounts. Google gives it the same `iCalUID` in every calendar, and Planify keeps it in `ical_uid`. Without it, such a meeting would be in conflict with itself.

An invitation without an answer has a link to Google. Planify cannot answer it, because it never changes anything in Google.

## Why it looks like this

The page used to start with notifications as large colored cards and end with a chart and four numbers. They took most of the space and answered no question of the morning. Now rows are divided by thin lines, and only the next event has a filled button.

## The menu at the side

It leads to the calendar, notes, notifications and settings and shows how many notifications are new. On a phone it opens from a button at the top.
