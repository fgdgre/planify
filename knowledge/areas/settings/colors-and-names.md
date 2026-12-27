---
kind: feature
state: draft
title: Colors and names of accounts
words: [palette, contrast, readable, rename account, label, which client, color of calendar, personal, work, google name, tell accounts apart]
covers: [app/features/settings/**, app/entities/calendar/constants/colors.ts]
relates: [settings.page, calendar.page, notifications.telegram]
sources: [94, 98, 101, 134]
---

With several accounts a person must see at once where an event comes from. Every account has a color and a name, and own events have a color too.

## One color, not three

A person picks one color for each account. Planify makes the background and the text from it, so the text can always be read, also for colors saved long ago. Earlier there were three pickers for each account, and it was easy to end up with yellow text on white. Colors of other accounts are faded, and Settings warns when two look almost the same.

The new colors are saved without a name, because a name of a color can become the name of the account, see below.

## Which name is shown in messages

1. The name typed for the account in Settings
2. Otherwise the label given to its color in an older version of Settings, if there is one
3. Otherwise the name from Google

Clearing a name goes back to the next one in this list.

## Why not only the name from Google

The accounts of one person usually all carry the same name. "Client A" says more than the third copy of one's own name.

## Where it is stored

In the preferences of the person, not in the Google account. Google never learns about it.
