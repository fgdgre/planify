---
kind: feature
state: draft
title: Event details and meeting links
words: [join meeting, zoom, google meet, teams, wrong account, ask to join, open in google, video call, button missing]
covers: [app/entities/calendar/composables/event-links.ts, app/entities/calendar/helpers/meeting-link.ts, app/entities/calendar/helpers/google-account-link.ts, app/entities/calendar/components/EventDetailsPanel.vue, app/widgets/calendar/composables/event-sidebar.ts]
relates: [calendar.page, notes.links, platform.text-safety]
sources: [59, 73]
---

A click on an event opens a panel with the time, place, the address of the person who created it, the description, notes and a button to join the call.

## Where the join link comes from

First the video link that Google keeps for the event. If there is none, a known address in the place or the description: Google Meet, Zoom, Teams, Webex, Whereby or Jitsi. Other addresses are not offered as a call.

## Why links open in the right Google account

With several Google accounts in one browser, a plain link opens in the first one, and the person has to ask to be let in. Links to Google events and Google Meet therefore name the account the event came from. Links to other services stay as they are.

## Declined meetings

Planify keeps the answer the person gave in Google. A declined meeting stays in the calendar, dimmed, because hiding it could look like missing data. It gives no reminders and no notifications, and Telegram leaves it out of the day.
