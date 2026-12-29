---
kind: feature
state: draft
title: Templates and repeating own events
words: [prepared event, save as template, reuse, same kind of meeting, faster, repeat every week, every monday, weekly, monthly, recurring, preset]
covers: [supabase/migrations/20261229120000_event_templates.sql, app/shared/lib/recurrence.ts, app/features/event-templates/**, app/entities/calendar/components/RepeatField.vue, app/widgets/calendar/helpers/template.ts, app/widgets/calendar/components/TemplateSidebar.vue, app/widgets/calendar/components/EventFields.vue]
relates: [calendar.no-google-writes, notes.links, notes.restore, calendar.priority]
sources: [35]
---

A template keeps what an event of one kind usually has: title, description, place, length, priority, and if wanted a time, days it repeats on and a note. Choosing one fills the form of a new event. Nothing is saved before the person presses Save, so a template is a start and not a rule.

## Where they live

In the form of a new event: its first section picks a template, makes one and opens the list to change or delete them. Writing a template happens in the same panel with the same fields, because a template is an event without a date. The shared fields are one part of the code, so both stay alike. A new template starts from what is already written in the event, and afterwards the event is there again as it was. They were in Settings first, but a template is something a person writes, like a note, and not a way Planify behaves. They have no page of their own, because most people need only a few and rarely change them.

## Times

A time the person clicked in the calendar is kept, because they just chose it. Only the length comes from the template. When a new event is opened without a time, the time of the template counts.

## The note

A template either has a prepared text, and each event gets a new note with it, or it links a note that already exists. The title of a new note ends with the date of the event, so twenty notes of the same kind can be told apart and found. If that note is deleted, the template stays and has no note.

## Templates from Google events

Any event can become a template. Only its text and length are copied. Google does not learn about it.

## Repeating own events

An own event can repeat every day, on chosen days of the week, every month or every year, until a last day. Every date is saved as an event of its own, like Google events are. That way reminders, notes, filters and priority work without a second set of rules. The price is a limit: up to 200 dates and at most a year ahead. Birthdays and other yearly events can go ten years ahead.

An event on the 31st uses the last day of a shorter month, so no month is left out. An event on 29 February uses the 28th in other years.

All dates share one note. Twenty empty notes would help nobody.

## Changing and deleting

Editing changes one date. Deleting asks: only this date, or this and all later ones. The log has one line for a series, not one for each date, and Restore brings all of them back with their notes.

## Assistants

An assistant cannot read templates or create repeating events. It can change or delete single dates when it is allowed to make changes.
