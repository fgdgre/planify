---
kind: decision
state: draft
title: How the app reaches its data
words: [write an endpoint, save a new kind of record, api, backend for frontend, rest, supabase client, usedb, typed queries, endpoints, realtime, websocket, fetch, retry, why no own backend]
covers: [app/shared/api/**, app/shared/constants/api.ts]
relates: [platform.row-rules, platform.demo, platform.public-pages, platform.database-changes]
sources: [33, 37, 45]
---

The browser asks the database directly. There is no server of ours in between.

## The one door

Everything goes through `useDb()`. It creates the connection when it is first needed, so public pages never open one. In the demo the same door leads to a small database in memory. No other code may create a connection.

## Rules

- Names of tables, server functions and channels come from `app/shared/constants/api.ts`. The type check finds a typo.
- Types of tables are generated from the live database, never written by hand.
- Changes by assistants and Restore are one database function each, so they happen completely or not at all. The app still saves an event and its note in separate requests. Handle the case that only the first one worked.
- What a browser must not know, such as keys, is done by a server function.

## Live updates

Only new notifications arrive by themselves, over the websocket of Supabase. Events do not. A page loads them again after a sync that this tab started. A change by a background job, an assistant or another tab appears with the next load.

## What to watch

Every request is tried up to three times after a network error, also when it writes. If only the answer got lost, something can be saved twice.

## When to think again

When another app, not only our own, needs the same data, or when a rule can no longer be written in the database.
