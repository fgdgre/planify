---
kind: decision
state: draft
title: Planify never changes Google events
words: [edit google, write, modify, sync back, move meeting, delete meeting, assistant change google event, accept invitation button, decline, rsvp, answer invitation]
covers: [supabase/migrations/20261212130000_tighten_client_write_access.sql, supabase/migrations/20261224090000_assistant_changes.sql]
relates: [calendar.google-sync, assistants.changes]
sources: [65, 103]
---

Planify only reads from Google Calendar. People edit Google events in Google, and assistants cannot edit them either.

An invitation is answered in Google too. Planify shows that an answer is missing and links to the event there.

## Why

- A mistake in Planify, or made by an assistant, must never reach other guests of a real meeting.
- People can try Planify without any risk for their work calendar.
- What Planify changes can be restored from the log. A change in Google could not be taken back that way.

## How it is enforced

The database lets a signed-in person add, change or delete only own events: rows with `is_internal` and without a Google account. Functions for assistants check the same and refuse Google events with an explanation.

One exception touches only our copy: a person, or an assistant that may make changes, can take a cancelled Google event out of Planify. Google does not notice it.

When an account is connected, Google also asks for permission to change events. Planify does not use it today. It is meant for a later feature that writes events to Google when the person asks for it.

## What is possible instead

Notes can be linked to Google events, and own events can stand next to them.
