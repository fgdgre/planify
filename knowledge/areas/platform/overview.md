---
kind: feature
state: draft
title: How the parts work together
words: [architecture, big picture, backend, frontend, server, stack, technology, nuxt, vue, supabase, netlify, edge functions, onboarding, where does what run]
covers: [nuxt.config.ts, package.json, supabase/functions/*/index.ts, supabase/functions/_shared/http.ts, supabase/functions/_shared/cors.ts, supabase/functions/_shared/origins.ts, supabase/functions/_shared/cron.ts]
relates: [platform.layers, platform.row-rules, platform.background-jobs, platform.pipeline]
sources: [43]
---

Planify has no server of its own that runs all the time. It is a website, a database and a few small functions.

## The parts

- **The site** is a set of files on Netlify. The app runs in the browser. It is written with Vue and Nuxt.
- **The database** is Postgres at Supabase. The browser talks to it directly, and rules in the database decide who may see what.
- **Server functions** at Supabase do what a browser must not do: talk to Google, to Telegram, to browsers and to AI assistants. Secret keys are used only there and in the database, never in the browser.
- **Jobs** in the database start some functions at fixed times.

## Who may call a server function

- Most need a signed-in person.
- The connection for assistants needs a sign-in of its own.
- Jobs and Telegram prove themselves with a secret value.
- Google only brings the browser back to one of them, with a signed request.
- Only our own sites may call them from a browser. The connection for assistants is the exception: it is open to any site and protected by its sign-in.

## Why this way

There is no machine to look after, and the protection sits next to the data.
