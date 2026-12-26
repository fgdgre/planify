---
kind: feature
state: draft
title: Events from Google
words: [refresh, update, load, synchronise, import, how often, delay, new meetings, old meetings, history, connect account, cron, interval, pull, fetch, background job, stale, out of date, not showing up]
covers: [supabase/functions/_shared/google-sync.ts, supabase/functions/_shared/google-event.ts, supabase/functions/_shared/google-series.ts, app/entities/google-account/**, supabase/functions/google-sync-all/**, supabase/functions/google-sync-events/**, app/features/integrations/google-calendar/helpers/sync.ts]
relates: [calendar.no-google-writes, calendar.cancelled-events, accounts.google-tokens]
sources: [32, 33]
---

Planify keeps a copy of the events of every connected Google account, so the calendar opens at once and works the same for all accounts. A person can connect up to three accounts.

## When events are refreshed

- Every 15 minutes in the background, for all active accounts, also when nobody has Planify open.
- When the app is open and the copy of an account is older than 5 minutes.
- At once with the refresh button.

## Which events are kept

Each sync loads the last 30 days and the next 90 days of the selected calendars. Older events that are already in Planify stay, but they are not refreshed. After an account is connected again, only events inside this window come back.

## Why a copy and not a live view

Asking Google on every page view was slow and used up requests. The copy also lets notes, notifications and reminders work with events of all accounts in the same way.
