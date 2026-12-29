---
kind: feature
state: draft
title: Priority of events
words: [important, urgent, high, low, normal, mark event, default priority of an account, override]
covers: [supabase/migrations/20261229090000_event_priority.sql, supabase/functions/_shared/priority.ts, app/shared/lib/priority.ts, app/features/settings/composables/priorities.ts, app/entities/calendar/composables/event-priority.ts]
relates: [calendar.no-google-writes, calendar.people-and-filters, settings.colors-and-names, notifications.telegram, notifications.browser, calendar.conflicts]
sources: [48]
---

An event has a low, normal or high priority. It shows what matters when a day is full, and it is the base for suggesting which of two meetings at the same time to keep.

## Where it comes from

1. The priority chosen for the event itself
2. Otherwise the default of its Google account, or of own events, from Settings
3. Otherwise normal

Choosing a priority for one event never changes the default. "Default from Settings" goes back to it.

## Repeating meetings

A choice counts for all dates or only for one. Dates that arrive from Google later take the choice made for the whole series, because Google sends new dates every day and nobody wants to mark a weekly meeting every week.

## Where it is shown

In the calendar, on Home, in the event panel, in notifications and in the filters. Only high and low are marked. A mark on every event would say nothing, so normal has none.

A notification keeps the priority the event had when the notification was made. Reminders use the priority of that moment.

## Google never learns about it

Priority exists only in Planify. The choices for Google events are also kept in a small private table by the ids of Google, so they survive when an account is disconnected and connected again. The default of the account does not, like its color and name.

## Assistants

An assistant cannot change priorities.
