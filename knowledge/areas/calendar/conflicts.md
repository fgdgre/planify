---
kind: feature
state: draft
title: Two events at the same time
words: [conflict, clash, double booked, two meetings, collision, keep both, which meeting matters more, overlapping meetings, warn me, two calls, weekly meetings that clash]
covers: [supabase/migrations/20261229150000_event_conflicts.sql, app/shared/lib/conflict-key.ts, app/entities/calendar/helpers/conflicts.ts, app/entities/calendar/components/EventConflict.vue]
relates: [calendar.priority, calendar.no-google-writes, notifications.feed, platform.background-jobs]
sources: [147]
---

Two meetings at the same time are easy to miss when they come from different calendars. Planify notices them, says which one matters more and helps to solve it. These are plain rules, no AI, so the same calendar always gives the same advice.

## What counts

Two events that share at least one minute and are not over. Whole-day, cancelled and declined events do not count, and neither does one meeting seen in two accounts. Own events count as accepted, because there is nobody to answer.

Declining one of the two in Google solves the conflict. Planify never answers for the person.

## What it suggests

Keep the event with the higher priority. With the same priority Planify does not guess and asks the person. The advice also says what was answered. It is written once, in the database, so the app, Telegram and the browser say the same.

## One change, one message

A conflict is part of the news about the event that caused it: "New event", "Invitation" or "Moved" says what the event overlaps. Two messages about one change were tried first and felt like noise. There is a message of its own only when there is no such news: the person moved their own event, changed an answer, has read the news already or has switched it off. A click on it opens the event that would have to go, because that is the one to decide about.

## Where it is shown

Both events have a mark in the calendar. The panel of an event names the other one and asks which matters more. An answer changes the priority of these events on this date only. "Keep both" turns the warning into one quiet line, also on Home, and can be taken back there.

## One message for a pair

The database remembers a pair by its two meetings and not by their dates, so two weekly meetings give one message. It also remembers how far apart the two begin. When one of them moves and they still overlap, this distance is new, and there is a new message. When both move together, nothing changed between them.

"Keep both" ends the messages about a pair for good, also after a move.

## Why not at once

A change only asks for a check. A job looks half a minute after the last change. One sync can move two meetings one after the other, and a check in between would report a conflict that is gone a second later. Telegram and the browser wait for the check with news about events, at most ten minutes, so they send one complete message.

Events that arrive with a newly connected account are remembered without a message. Otherwise the first minute would bring dozens of them.

## Assistants

An assistant sees neither the pairs nor the choices, and it cannot decide to keep both.
