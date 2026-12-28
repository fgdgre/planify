---
kind: feature
state: draft
title: Telegram reminders
words: [bot, message before meeting, phone, how early, minutes before, today, tomorrow, chat, remind me, ping, push message, notify before]
covers: [supabase/functions/telegram-remind/**, supabase/functions/telegram-webhook/**, supabase/functions/telegram-link/**, supabase/functions/_shared/telegram-remind.ts, supabase/functions/_shared/telegram-notify.ts, supabase/functions/_shared/telegram-messages.ts, supabase/functions/_shared/telegram-bot.ts, supabase/functions/_shared/telegram-api.ts, supabase/functions/_shared/telegram-store.ts, supabase/functions/_shared/telegram-note.ts, supabase/functions/_shared/telegram-link.ts, app/features/integrations/telegram/**]
relates: [notifications.feed, notifications.browser, calendar.google-sync]
sources: [79, 84, 90]
---

A person can connect a Telegram chat and get a message before each event with the title and the time. The place, the meeting link, the first note, the organizer and the account can be shown or left out.

## When a reminder is sent

One to three times before the event: 5, 10, 15, 30 or 60 minutes, 15 by default. A job looks for due reminders every 5 minutes, so a message can come up to 5 minutes later than chosen. With the choice "5 minutes before" it can arrive just as the event starts. Each reminder is sent once; only after a crash it may come twice. All-day, cancelled and declined events get none.

## News in Telegram

What appears under Notifications can also come to Telegram, for each kind separately. New events, invitations, moved and cancelled events and broken connections are on by default. Several changes at once come as one list. What was already read in the app is not sent, and neither is anything older than an hour.

## Connecting a chat

Settings gives a link with a one-time key that works for 15 minutes. Only a mixed-up form of the key is stored, so a copy of the database could not be used to connect a chat. Pressing Start in Telegram finishes it.

## Commands

`/today` and `/tomorrow` show the day, with events that began earlier and still run, `/settings` shows the choices, `/stop` disconnects. The chosen times and details stay, because browsers use them too.

## Time zone

The bot has no browser to ask, so it uses the time zone saved in the settings. The app saves the zone of the device once if none is saved.
