---
kind: feature
state: draft
title: Notifications in the app
words: [alerts, inbox, invited, new meeting, changes, bell, unread, repeating meeting, spam, too many]
covers: [app/features/notification-center/**, app/entities/notification/**, supabase/migrations/20261215120000_recurring_event_notifications.sql, supabase/migrations/20261205120000_notification_types.sql]
relates: [notifications.telegram, calendar.cancelled-events]
sources: [67]
---

One page lists what changed in all connected calendars: new events, invitations, cancellations and changes of accounts. Each kind can be turned off in Settings.

## Repeating meetings

A new repeating meeting gives one notification for the whole series. Without this, one invitation to a weekly meeting would create a dozen of them.

## Why a page and not emails

Google already sends emails, one by one and for each account. The value of Planify is one place for all accounts.
