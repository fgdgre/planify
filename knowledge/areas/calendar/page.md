---
kind: feature
state: draft
title: The calendar page
words: [day view, week view, month, list, agenda, create event, drag, drop, resize, move event, click on empty slot, search events, filter, hide account, working hours, night]
covers: [app/widgets/calendar/composables/useCalendarApp.ts, app/entities/calendar/helpers/filters.ts, app/entities/calendar/helpers/range.ts, app/pages/app/calendar.vue, app/widgets/calendar/composables/drag-to-create.ts]

While the form of a new event is open, its preview can be moved to another time or day and stretched at both ends. The form follows at once. This works with a mouse, on a phone the form covers the calendar.
relates: [calendar.people-and-filters, calendar.no-google-writes, calendar.phones, calendar.event-details, settings.colors-and-names]
sources: [54, 56, 57, 134]
---

All events of all accounts on one grid. On a wide screen there are a day, a week, a month and a list. On a phone there are a day, a month with its agenda and a list.

## Making and moving events

- A click on an empty time makes an own event of one hour. Pulling over several hours makes a longer one and shows it right away, in quarters of an hour. The preview stays on the grid while the form is open and follows its title and time. A click on a day makes an all-day event.
- Own events can be moved and made longer with the mouse. Google events stay where they are.

## Finding events

- Each account and the own events can be hidden. The choice is remembered in this browser.
- One line above the grid has the search and the filters, see "People and filters". The buttons that move the calendar stand right above the grid.
- Overlapping events stand side by side, so none hides another.

## Why the whole day is there

The grid holds all 24 hours, so an event at night is never out of reach. It opens at working hours, and again when the date or view changes. In between, the scrolling of the person is left alone.

The event whose panel is open has a ring, and the others step back, like in a search. What it overlaps stays in sight.
