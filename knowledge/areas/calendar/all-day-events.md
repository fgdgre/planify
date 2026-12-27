---
kind: decision
state: draft
title: How all-day events are stored
words: [whole day, wrong day, day shifted, holiday, vacation, birthday, last day, time zone bug]
covers: [app/entities/calendar/helpers/event-days.ts]
relates: [calendar.google-sync]
sources: [105]
---

An all-day event is a day, not a moment. If it is treated as a moment, people west of London see it on the day before.

## The rule

- Google stores the day after the last one as the end. Own events store the last day itself.
- One helper of the app reads both kinds and returns plain days. Everything in the app that shows or saves an all-day event uses it, also the date pickers. The server functions have their own version of the same rule.
- Never turn an all-day date into a local time.

## Why the two kinds are not stored the same way

Google events are kept as Google sends them, so a sync never has to guess whether a value was already changed by us.
