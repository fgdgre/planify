---
kind: decision
state: draft
title: When a note is changed in two places
words: [overwrite, two tabs, lost text, save conflict, simultaneous, version, someone else edited, assistant edited while typing, clobber, newer, race, last write wins, stale]
covers: [app/features/notes/composables/notes.ts, app/features/notes/composables/note-conflict.ts, app/features/notes/components/NoteConflictModal.vue, supabase/migrations/20261225090000_note_text_edits.sql]
relates: [notes.restore, assistants.changes]
sources: [107]
---

A note can be open in the app while another tab or an assistant changes it. Saving must not silently destroy the other text.

## In the app

Save works only when the note is still the version that was opened. If it is not, Planify shows the other version and asks: keep editing, use that one, or save mine. This also covers unsaved drafts that come back after a reload.

## For assistants

- Adding text to the end and changing single words are safe, because the database does them on the newest version.
- Writing over a whole note needs the version the assistant read. If the note was changed since, nothing is saved.

## Why no automatic merge

Mixing two texts can give a third one that nobody wrote. Asking is slower, but the person stays in control. A version that was saved over can be restored from the log.
