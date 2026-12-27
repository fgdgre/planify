---
kind: guard
state: draft
title: Limits of an account
words: [maximum, how many notes, quota, too long, size, storage full, abuse, flood, spam, ddos, characters, cap, insert fails, rows, error, refused, too many, bulk, import]
covers: [supabase/migrations/20261226090000_account_limits.sql]
relates: [notes.restore, platform.row-rules]
sources: [111]
---

One account must not be able to use up the space or speed of everybody else. The limits are far above normal use.

## The numbers

- 5,000 notes, up to 500,000 characters each and 20 MB together
- 10,000 own events and 20,000 links between notes and events
- 20,000 changes in an hour
- Three Google accounts

## Rules

- Events from Google are never refused, so a sync cannot fail because of a limit.
- When an account is full, editing and deleting still work. Only growing is refused, with a message in plain words.
- After too many changes in an hour, adding and editing notes and events pause for a while. Deleting still works.
- The database enforces the limits, so they hold for the app, for assistants and for anyone who calls it directly.
