---
kind: feature
state: draft
title: Jobs that run by themselves
words: [cron, schedule, every 15 minutes, cleanup, automatic, nightly, timer]
covers: [supabase/functions/google-sync-all/**, supabase/functions/telegram-remind/**, supabase/functions/browser-remind/**, supabase/functions/_shared/cron.ts, supabase/migrations/20261226090000_account_limits.sql, supabase/migrations/20261224090000_assistant_changes.sql]
relates: [calendar.google-sync, notifications.telegram, notifications.browser, notes.restore]
sources: [49, 79, 103, 111]
---

The database starts five jobs. Nobody has to be signed in for them.

## The jobs

- **Every 15 minutes:** load new events from Google for all active accounts.
- **Every 5 minutes:** send due Telegram reminders and news.
- **Every 5 minutes, on its own:** send the same to connected browsers. A problem in one channel does not touch the other.
- **Every hour:** shorten very long logs and lists of notifications.
- **Every night:** delete copies for restoring that are older than 30 days.

## When a job fails

- The next run does the work, because every job asks what is due now and not what it missed.
- One broken Google account does not stop the others.
- A Telegram message is sent first and noted second. After a crash a message may come twice, which is better than not at all.
