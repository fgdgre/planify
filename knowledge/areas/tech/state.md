---
kind: decision
state: draft
title: Where the state of the app lives
words: [next user on the same computer, old data after log out, clear on logout, pinia, store, composable, global state, reactive, cache, sign out, duplicated requests, reload data]
covers: [app/entities/*/stores/**, app/features/*/stores/**, app/plugins/auth-listener.client.ts, app/shared/lib/safe-storage.ts]
relates: [platform.layers, tech.data-access]
sources: [33, 43]
---

Data that several places need is in a Pinia store. Everything else stays in the component or composable that uses it.

## Who does what

- **Store:** holds data and simple changes to it. It does not load anything by itself.
- **Composable:** loads, saves, shows errors, and writes the result into the store.
- **Address of the page:** the open event and the open note, so a link or a reload opens them again. `?date` and `?focus` only choose where the calendar opens and are then removed.

## Rules

- A new store with private data must be added to the sign-out in `app/plugins/auth-listener.client.ts`. It is not emptied by itself.
- Accounts and preferences are loaded once per visit. Before this, every change of the page loaded everything again for every account.
- Several callers of the sync with Google wait for one run.

## What to watch

The home page and the event picker of notes read one shared list of events, and the calendar grid keeps a copy. Loading another range, even in the picker, replaces what the home page shows.

Never use `localStorage` directly. In the frame of the demo even reading it fails. `getSafeStorage()` handles this.
