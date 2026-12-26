---
kind: feature
state: draft
title: The calendar page
words: [day view, week view, month, list, agenda, create event, drag, drop, resize, move event, click on empty slot, search events, filter, hide account, working hours, night]
covers: [app/widgets/calendar/composables/useCalendarApp.ts, app/entities/calendar/composables/calendar-filters.ts, app/entities/calendar/stores/calendar-filters.ts, app/entities/calendar/helpers/filters.ts, app/entities/calendar/helpers/range.ts, app/pages/app/calendar.vue]
relates: [calendar.no-google-writes, calendar.phones, calendar.event-details, settings.colors-and-names]
sources: [54, 56, 57]
---

All events of all accounts on one grid. On a wide screen there are a day, a week, a month and a list. On a phone there are a day, a month with its agenda and a list.

## Making and moving events

- A click on an empty time makes an own event of one hour. Pulling over several hours makes a longer one. A click on a day makes an all-day event.
- Own events can be moved and made longer with the mouse. Google events stay where they are.

## Finding events

- Each account and the own events can be hidden. The choice is remembered in this browser.
- Search looks at the title, description and place of the loaded days, and at the Google name and email of the account. Choosing a result moves the calendar to it.

## Why the whole day is there

The grid holds all 24 hours, so an event at night is never out of reach. It opens at working hours, and again when the date or view changes. In between, the scrolling of the person is left alone.
