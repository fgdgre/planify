---
kind: feature
state: draft
title: Cancelled events
words: [called off, meeting cancelled, disappeared, remove from calendar, declined, deleted in google, get rid of, still showing, hide, clean up, crossed out]
covers: [supabase/functions/_shared/google-sync.ts, supabase/migrations/20261206130000_keep_cancelled_events.sql, supabase/migrations/20261223130000_account_labels_and_cancelled_series.sql]
relates: [calendar.google-sync, notifications.feed, notes.restore]
sources: [98]
---

When a meeting is called off or deleted in Google, Planify keeps it in the calendar, marked as cancelled, and tells the person in Notifications.

## Why it stays

An event that silently disappears is easy to miss, and its notes would lose their place. The person decides when it goes.

## Removing it

"Remove from calendar" takes out the cancelled event together with all other cancelled dates of the same series, past and future. Dates of the series that still take place stay. The removal can be restored from the log for 30 days, as long as its Google account is still connected.
