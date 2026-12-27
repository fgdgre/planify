---
kind: decision
state: draft
title: Dates and time zones in the code
words: [test green on my laptop and red elsewhere, colleague in another country, timezone bug, utc, iso, temporal, date-fns, dayjs, moment, daylight saving, wrong day, wrong hour, timestamp]
covers: [app/entities/calendar/helpers/event-days.ts, app/entities/calendar/helpers/range.ts, supabase/functions/_shared/telegram-time.ts]
relates: [calendar.all-day-events, settings.time-zone, tech.calendar-grid]
sources: [78, 84]
---

A moment is stored in UTC and shown in the time zone of the reader. A day is not a moment and is never converted.

## Rules

- The app shows the time zone of the device. The server uses the saved one, because it has no device to ask.
- Never add 24 hours to get tomorrow. Twice a year a day has 23 or 25 hours. Move the date, not the hours.
- "In this week" means that an event touches the week, not that it lies inside it.
- Tests of dates run in several time zones. A test that passes only in ours proves little.

## Tools

The calendar grid works with Temporal, because its library asks for it. The date pickers use `@internationalized/date`, the type of dates Reka UI works with. Everything else uses the plain dates of the browser and the helpers in `event-days.ts`. The server functions have a small file of their own. Do not add another library for dates.
