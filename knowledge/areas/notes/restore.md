---
kind: feature
state: draft
title: The log and restoring things
words: [undo, recover, get back, deleted by mistake, history, trash, bin, bring back, accident, who changed]
covers: [supabase/migrations/20261224090000_assistant_changes.sql, supabase/migrations/20261226090000_account_limits.sql, app/features/notification-center/composables/useActivityLog.ts]
relates: [assistants.changes, accounts.limits, notes.conflicts]
sources: [103, 104, 111]
---

Every change to notes and own events is written to the log under Notifications. It says what changed and who did it: the person or a named assistant.

## What can be restored

Deleted notes and events with their links, earlier versions of edited ones, changed links and removed cancelled events. Restore works for 30 days and also for the person's own changes. After that the copies are deleted.

## Limits

- An account keeps its newest 1,000 copies, up to 20 MB. When there are more, the oldest entries stay in the log but lose Restore.
- The log keeps the newest 10,000 entries.
- Deleting the Planify account deletes all copies at once.
- An assistant can undo only what it did itself.
