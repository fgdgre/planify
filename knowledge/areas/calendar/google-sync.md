---
kind: feature
state: draft
title: Events from Google
words: [refresh, update, load, synchronise, import, how often, delay, new meetings, old meetings, history, connect account, cron, interval, pull, fetch, background job, stale, out of date, not showing up]
covers: [supabase/functions/_shared/google-sync.ts, supabase/functions/_shared/google-event.ts, supabase/functions/_shared/google-series.ts, supabase/functions/_shared/google-reconcile.ts, app/entities/google-account/**, supabase/functions/google-sync-all/**, supabase/functions/google-sync-events/**, app/features/integrations/google-calendar/helpers/sync.ts]
relates: [calendar.people-and-filters, calendar.no-google-writes, calendar.cancelled-events, accounts.google-tokens]
sources: [32, 33]
---

Planify keeps a copy of the events of every connected Google account, so the calendar opens at once and works the same for all accounts. A person can connect up to three accounts.

## When events are refreshed

- Every 15 minutes in the background, for all active accounts, also when nobody has Planify open.
- When a person opens the home page, the calendar, the notes or the notifications and the copy of an account is older than 5 minutes. The same happens when the person returns to a tab with one of these pages.
- At once with the refresh button.

## Which events are kept

Each sync loads the last 30 days and the next 90 days of the main calendar of each account. Other calendars are not loaded yet. Older events that are already in Planify stay, but they are not refreshed. After an account is connected again, only events inside this window come back.

The guests of each event are kept too, see "People and filters".

## When an event is missing from the answer of Google

It is not called cancelled at once. Planify asks Google about this one event. Only when Google says that it is gone or cancelled, it is marked as cancelled. It can also be missing because it was moved more than 90 days ahead, then it gets its new date, or because it is an old event at the edge of the 30 days, then nothing changes.

When the time of a whole series changes, Google replaces its dates with new ones. Planify pairs each old date with the nearest new one, so the notes stay with the series.

## When Google refuses the connection

A person can take the access away in Google, or it expires. Then the account is marked, the person gets a notification and Settings shows "Reconnect". This works with three accounts too. Connecting the same account again keeps its events and notes.

## Why a copy and not a live view

Asking Google on every page view was slow and used up requests. The copy also lets notes, notifications and reminders work with events of all accounts in the same way.
