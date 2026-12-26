---
kind: term
state: draft
title: Names we use
words: [glossary, vocabulary, meaning, definition, terminology]
relates: [calendar.google-sync, notes.links, assistants.connect, notes.restore]
---

Use one name for one thing, in the app, in the code and in these texts.

## Own event

An event made in Planify. In the code: internal, `is_internal`. It exists only in Planify and can be changed there.

## Google event

A copy of an event from a connected Google account. Planify shows it and never changes it in Google.

## Series

A repeating Google event. Every date is an event of its own, joined by `recurring_event_id`.

## Link

The connection between a note and an event, one row in `note_events`.

## Assistant

An AI program of the person, such as Claude, that the person allowed to use their Planify data. In the code also: MCP client, OAuth client.

## Log

The list of changes under Notifications, with Restore. In the code: `activity_log`.

## Account name

The name a person gives a connected Google account in Settings. Messages use it instead of the name from Google.
