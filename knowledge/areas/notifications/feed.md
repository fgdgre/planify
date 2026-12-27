---
kind: feature
state: draft
title: Notifications in the app
words: [not answered, waiting for you, type, needs you, filter, log, alerts, inbox, invited, new meeting, changes, bell, unread, repeating meeting, spam, too many]
covers: [app/features/notification-center/**, app/entities/notification/**, supabase/migrations/20261215120000_recurring_event_notifications.sql, supabase/migrations/20261205120000_notification_types.sql, app/pages/app/notifications.vue]
relates: [notifications.telegram, calendar.cancelled-events]
sources: [67, 134]
---

One page lists what changed in all connected calendars: new events, invitations, moved and cancelled meetings. It also lists changes of accounts and settings, own events that were created or deleted, and reminders sent to Telegram. Each kind except the reminders can be turned off in Settings.

## Each line names its type

The type stands in its own column with its own color, so the list can be read by type or by day. The filter and the switches in Settings use the same types: a new type is one more entry in one list.

## What waits for the person

Invitations without an answer are marked "Not answered", and lost accounts "Connect again". The mark stays on the line itself, and a filter shows only these lines. A separate section on top was tried and removed: it took events out of their day and looked like a second list.

## Switches

Types are in groups that open and close, with one column for each channel. A new channel is one more column, and a whole group can be switched at once.

## Moved meetings

A notification shows the new and the old time. It comes only for a new time, not for other changes, and only when somebody else organizes the meeting: nobody needs news about what they moved themselves. Past and declined meetings are left out. A moved series gives one notification.

## Repeating meetings

A new repeating meeting gives one notification for the whole series. Without this, one invitation to a weekly meeting would create a dozen of them.

## Why a page and not emails

Google already sends emails, one by one and for each account. The value of Planify is one place for all accounts.
