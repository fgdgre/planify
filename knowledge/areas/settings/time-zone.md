---
kind: feature
state: draft
title: The time zone
words: [travel, abroad, wrong hour, clock, utc, summer time, device zone, moved to another country]
covers: [app/features/settings/helpers/time-zone.ts, app/features/settings/components/TimeZoneSettings.vue, app/shared/lib/time-zone/**, supabase/functions/_shared/telegram-time.ts]
relates: [notifications.telegram, calendar.all-day-events, assistants.connect]
sources: [78, 84]
---

The app shows times in the zone of the device. A zone is also saved with the preferences, because Telegram messages and assistants have no device to ask.

## How it is chosen

- Until the person picks one, the zone of the device is used and saved once.
- A saved zone is never replaced silently. If the device is in another zone, Settings shows both and offers to change it.
- If a saved zone cannot be read, messages use UTC.

## What it affects

The hours in Telegram and in answers to assistants, and what they call "today" and "tomorrow". Events with a time are stored as exact moments and do not change. All-day events are plain days.
