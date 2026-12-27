---
kind: decision
state: draft
title: Where pages are built
words: [view source, /app is empty, page source, ssr, static, prerender, spa, client side rendering, nuxt generate, hydration, payload, why not server rendering, slow first load]
covers: [nuxt.config.ts, app/shared/constants/public-routes.ts, scripts/csp-inline-hashes.mjs]
relates: [landing.search-engines, platform.public-pages, platform.demo]
sources: [61]
---

Public pages are finished files, made once when we publish. The app itself is built in the browser. There is no server that renders pages.

## Why two ways

- Search engines and AI assistants often do not run scripts. Before, they saw an empty page.
- The app is private and different for everybody, so there is nothing to prepare.

The list of pages that are built in the browser is in `routeRules` in `nuxt.config.ts`. A new public page needs no entry there, but other places have to know it: `getRouteAccess` (otherwise visitors are sent to the sign-in), the list of pages in `features/landing`, `sitemap.xml`, `llms.txt` and the check of pages in the pipeline.

## What to watch

- Code of a public page also runs while the files are made. `window` and the date of the visitor do not exist there.
- `payloadExtraction` stays off. When it was on, the data of the finished page replaced the data of the demo and its icons disappeared.
- Every finished page contains one small script that changes with each build. Its fingerprint is written into the security headers during the build.
- The first script file has a limit of 650 KB, and above it the pipeline fails. Heavy code is loaded later, when it is needed.

## When to think again

When pages need content that changes several times a day, or when private pages must be readable without scripts.
