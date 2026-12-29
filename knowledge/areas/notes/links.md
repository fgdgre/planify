---
kind: feature
state: draft
title: Notes and events
words: [notes page, groups, tabs, find note, connect note, attach, several events, many meetings, one note, standalone, reconnect, lost link, disconnect google account, relation, belong, join table]
covers: [supabase/migrations/20261212120000_note_events.sql, supabase/migrations/20261225100000_keep_note_links.sql, app/features/notes/**, app/pages/app/notes.vue]
relates: [calendar.people-and-filters, notes.conflicts, notes.restore, calendar.google-sync]
sources: [62, 63, 98, 108, 134]
---

A note can stand alone or be linked to any number of events, own ones and Google ones. An event can have many notes. Notes live only in Planify and are never written into a Google event.

## The notes page

Notes stand in three groups: coming meetings, past meetings, and notes on their own. A note with several events goes by its next one, or by the last one when all are over. Each group shows its first eight notes, on a phone four. "Show more" adds the next ones in the same place, and a group can be folded. Earlier "Show all" opened one group alone, and people wondered where their coming meetings had gone. A long list of past notes is separated by month.

The search and the filters by person and account look at all notes, also by the people of their events.

## What happens to links

- When an event is deleted, its notes stay and lose only that link.
- When a note is deleted, the events stay.
- When a Google account is disconnected, its events go. The links are remembered and come back after the account is connected again and the event is loaded.

## Unlinking and moving

"Unlink" saves the note first and then shows it on its own, with an undo. Nothing disappears from view. "Move to another event" lets the person choose the new event and then replaces the link.

A new note made from an event starts with a title like "Note Sprint planning (Dec 23, 2026)". It follows the name and date of the event until the person changes the title or saves the note.

## How links survive a new connection

Our own event ids change when an account is connected again, but the ids of Google do not. Before the events go, the database remembers the note, the Google account, the calendar and the event id of Google. It is a small private table that only the database uses.

## Limits

An event older than 30 days is not loaded again, so its notes stay without it. An event more than 90 days ahead gets its notes back when it comes closer. The same meeting in another Google account has another id and is not matched.
