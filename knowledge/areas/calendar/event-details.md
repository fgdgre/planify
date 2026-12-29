---
kind: feature
state: draft
title: Event details and meeting links
words: [duplicate, overlap, edit note, double sidebar, join meeting, zoom, google meet, teams, wrong account, ask to join, open in google, video call, button missing]
covers: [app/entities/calendar/composables/event-links.ts, app/entities/calendar/helpers/meeting-link.ts, app/entities/calendar/helpers/google-account-link.ts, app/entities/calendar/components/EventDetailsPanel.vue, app/entities/calendar/components/EventActions.vue, app/entities/calendar/components/EventPeople.vue, app/entities/calendar/composables/event-context.ts, app/widgets/calendar/composables/event-sidebar.ts, app/widgets/calendar/components/EventSidebar.vue]
relates: [calendar.page, calendar.people-and-filters, notes.links, platform.text-safety]
sources: [59, 73, 134]
---

A click on an event opens a panel. It says when the event is, which account it comes from, whether it overlaps another one or was moved, who organizes it, who else comes, and what the person answered. Then come the place, notes and the description.

## One main button

The panel has one filled button that fits the moment: remove a cancelled event, join a call that is not over, edit an own event, or add the first note. Everything else is quiet. Several strong buttons side by side made people read all of them each time.

## The form of an own event

Every section is one quiet line with a fixed place: template, title, time, repeat, place, description, priority, note. A click opens only that one, and nothing else moves. With all fields open the form was hard to read. Buttons that added fields in the order of the clicks made the form look different every time. Tabs would hide what is filled in, and a mistake could be on a tab nobody sees.

## Closing without losing text

Esc closes what is on top: a menu, a window, then the panel. When something is written, closing, going back or opening another page asks first.

## Notes beside the event

A click on a note opens it in a wide part on the left, and the event stays on the right. Long notes need the room. On a phone the note takes the whole screen.

## Where the join link comes from

First the video link that Google keeps for the event. If there is none, a known address in the place or the description: Google Meet, Zoom, Teams, Webex, Whereby or Jitsi. Other addresses are not offered as a call.

## Why links open in the right Google account

With several Google accounts in one browser, a plain link opens in the first one, and the person has to ask to be let in. Links to Google events and Google Meet therefore name the account the event came from. Links to other services stay as they are.

## Declined meetings

Planify keeps the answer the person gave in Google. A declined meeting stays in the calendar, dimmed, because hiding it could look like missing data. It gives no reminders and no notifications, and Telegram leaves it out of the day.

## The panel is not a window

The panel for events, notes and templates has its own background color and no dark backdrop, so the calendar stays readable next to it and can still be scrolled. A click beside the panel closes it.
