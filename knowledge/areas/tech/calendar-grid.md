---
kind: decision
state: draft
title: The library behind the calendar grid
words: [what draws the week view, pull a meeting to another hour, schedule-x, schedule x, sx, drag and drop, resize events, version 3, version 4, premium, license, fullcalendar, temporal polyfill, why not upgrade]
covers: [app/widgets/calendar/composables/useCalendarApp.ts, app/pages/app/calendar.vue, app/entities/calendar/helpers/view.ts, app/entities/calendar/helpers/scroll.ts]
relates: [calendar.page, tech.updates, tech.dates]
sources: [53, 56]
---

The grid is Schedule-X. We stay on version 3 on purpose.

## Why version 3

From version 4 on, dragging and resizing events are paid plugins, see [its migration guide](https://schedule-x.dev/docs/calendar/major-version-migrations). Planify uses both, and it is free. Version 3 has them for free. Its last version is from January 2026.

Version 3 is made for version 0.3 of the Temporal package, so that one stays as well. Update all packages of Schedule-X together.

## What we rely on

- Some things have no public setting, so we reach into the inner state of the library: the shown range, the view and date, the height, the colors and the element of the grid. These places use `$app`. After an update `view.ts` fails loudly, but `useCalendarApp.ts` just stops working without an error. Look there first.
- Its look is changed in `widgets/calendar/styles/calendar.css`, and a few states with `:deep()` in the calendar page.
- On touch screens dragging is off, because it would fight with scrolling.

## When to think again

- Version 3 stops working with a new version of Vue or a browser.
- We need something only version 4 has.

The choices then: pay for the plugins, write dragging ourselves on version 4, or change the library. Schedule-X is known only to the calendar widget, the calendar page and three helpers in `entities/calendar/helpers`: `index.ts`, `view.ts` and `scroll.ts`. Browser tests also look for its class names.
