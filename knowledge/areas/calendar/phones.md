---
kind: decision
state: draft
title: The calendar on phones
words: [mobile, touch, swipe, finger, small screen, cannot drag, iphone, android, tablet]
covers: [app/widgets/calendar/composables/useCalendarSwipe.ts, app/widgets/calendar/composables/useCalendarApp.ts, app/entities/calendar/helpers/range.ts]
relates: [calendar.page]
sources: [53, 54, 55]
---

On a phone the calendar opens as one day. A swipe to the side goes to the next or previous one, and the list view shows the whole month at a glance.

## Why events cannot be dragged with a finger

A drag would start a moment after the finger lands on an event. Almost every scroll that begins on an event would then move it by accident. Instead, a tap on an event opens it and a tap on an empty time makes a new one.

## Why a day loads a whole week

Search looks only at loaded days. With one day loaded it would find nothing, so the day view loads the week around it. The neighbouring days are also there at once when the person swipes.
