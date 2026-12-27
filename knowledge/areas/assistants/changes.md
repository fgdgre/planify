---
kind: decision
state: draft
title: Letting an assistant change things
words: [edit, write access, create event, delete note, daily limit, permission switch, dangerous, allow changes, checks, tool, allowed to touch, mcp tool]
covers: [supabase/migrations/20261224090000_assistant_changes.sql, supabase/migrations/20261225090000_note_text_edits.sql, supabase/functions/_shared/assistant-changes.ts, supabase/functions/_shared/assistant-store.ts, supabase/functions/_shared/note-html.ts]
relates: [assistants.access, calendar.no-google-writes, notes.restore, notes.conflicts]
sources: [103, 104, 107]
---

An assistant can only read until the person turns on "Can make changes" for it in Settings. Then it can create, change and delete notes and own events, and link them.

## Rules

- Off by default, for each assistant separately. After a disconnect, a new connection starts with reading only.
- An assistant cannot turn the switch on for itself.
- Google events are never changed. An assistant can only take a cancelled one out of Planify.
- Every change is in the log with the name of the assistant. Edits, deletions and link changes can be restored for 30 days. Something created is simply deleted.
- Settings, Google accounts, Telegram, notifications and the log stay closed.

## Why there is no daily limit for assistants

A limit would stop honest work and not prevent harm: one wrong deletion is enough. Restoring solves the real problem. The general limits of an account still apply.

## How changes are made

Assistants cannot write to tables. They call a small set of database functions that check the permission, the owner and the size every time.
