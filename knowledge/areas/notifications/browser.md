---
kind: feature
state: draft
title: Notifications in the browser
words: [chrome, web push, desktop notification, system notification, service worker, vapid, allow notifications, blocked, second channel, computer, laptop]
covers: [supabase/functions/browser-link/**, supabase/functions/browser-remind/**, supabase/functions/_shared/browser-push.ts, supabase/functions/_shared/browser-messages.ts, supabase/functions/_shared/browser-remind.ts, supabase/functions/_shared/browser-store.ts, supabase/migrations/20261228120000_browser_notifications.sql, scripts/push-keys.mjs, app/features/integrations/browser/**, app/shared/lib/push.ts]
relates: [notifications.telegram, notifications.feed, platform.background-jobs]
sources: [141]
---

Reminders and news can also come as system notifications of the browser, even when Planify is not open. It is for people who sit at a computer and do not use Telegram.

## What is shared with Telegram and what is not

The reminder times and "Show in messages" are one choice for both channels. The types of news are chosen for each channel. With both channels on, a reminder comes in both, because the person chose both.

What was sent is remembered for each browser. If it was remembered once for everybody, the first channel would silence the others.

## Several browsers

A person can connect up to ten browsers, for example at home and at work. A browser belongs to one person: when somebody else connects the same one, it leaves the first person. Signing out disconnects it, and so does another person who signs in.

## How a message travels

Every browser has its own address at a push service of its maker. We encrypt the text, so that service can't read it. We send only to the known push services, because the address comes from outside and must not lead our server anywhere else.

A reminder that could not be delivered is thrown away when the event starts, news after twelve hours. An address that no longer exists is deleted.

## The script in the browser

`push-worker.js` only shows notifications and opens a page after a click. It keeps no pages, so it can never show an old version of Planify. A click opens only our own pages, and "Join" only an https link.

We ask for the permission after a click on "Turn on", never by ourselves. After a "no", a website can't ask again, so Settings explains how to allow it.

## The key

One pair of keys proves that a message comes from Planify. `pnpm push:keys` makes it and saves it in Supabase without showing it. It must never be replaced without need: every connected browser would stop getting messages.

## Limits

A computer that is switched off gets nothing, and the browser has to run, so Telegram is the better channel for the phone. The job runs every 5 minutes, so a reminder can come up to 5 minutes late. On an iPhone this works only for a site on the Home Screen, which we do not support yet.
