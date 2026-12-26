---
kind: feature
state: draft
title: Colors and names of accounts
words: [rename account, label, which client, color of calendar, personal, work, google name, tell accounts apart]
covers: [app/features/settings/**, app/entities/calendar/constants/colors.ts]
relates: [settings.page, calendar.page, notifications.telegram]
sources: [94, 98, 101]
---

With several accounts a person must see at once where an event comes from. Every account has a color and a name, and own events have a color too.

## Which name is shown in messages

1. The name typed for the account in Settings
2. Otherwise the label given to its color in an older version of Settings, if there is one
3. Otherwise the name from Google

Clearing a name goes back to the next one in this list.

## Why not only the name from Google

The accounts of one person usually all carry the same name. "Client A" says more than the third copy of one's own name.

## Where it is stored

In the preferences of the person, not in the Google account. Google never learns about it.
