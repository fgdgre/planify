---
kind: feature
state: draft
title: People and filters
words: [guest, attendee, invited, participant, colleague, organizer, find by person, search, filter by account, my answer, not answered, with notes, who comes, find meeting with]
covers: [supabase/migrations/20261227180000_people_and_filters.sql, app/entities/calendar/composables/event-filter.ts, app/entities/calendar/composables/calendar-filters.ts, app/entities/calendar/stores/calendar-filters.ts, app/widgets/calendar/components/CalendarFilters.vue, app/widgets/calendar/components/CalendarResults.vue]
relates: [calendar.page, calendar.google-sync, notes.links, assistants.access]
sources: [132, 134]
---

Events can be found by a word, a person, an account, the own answer, notes, and more: a call link, repeating, whole day, cancelled. Filters add up: each one makes the result smaller. In the grid everything else fades. As a list, all matching days are shown, the coming ones first.

## Why the database does the search

The browser holds only the days on the screen. A search in the browser would miss a meeting from last month and say that there is none. The list shows up to 300 events, the nearest to today.

## Who counts as a person

The organizer and the guests, without the own addresses, rooms and calendars of groups. The number beside a name counts all stored events with this person.

## What we keep about guests

Address, name and answer, for up to 100 guests of an event. When Google leaves the list out, which it does for very big meetings, the guests we already have stay. Guests go together with their event.

## Who can read guests

Only the owner of the event. AI assistants cannot: a person who connects an assistant shares their own data, not the addresses of everybody they meet.
