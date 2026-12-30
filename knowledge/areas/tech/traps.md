---
kind: decision
state: draft
title: Things that surprised us
words: [works on localhost but refused on the live site, third party script, gotchas, pitfalls, strange behaviour, debugging, it works locally, common mistakes, weird bug, known issues, local setup problem]
covers: [app/middleware/google-calendar-events.ts, scripts/csp-inline-hashes.mjs, public/_headers]
relates: [tech.rendering, tech.calendar-grid, platform.tests, platform.database-changes]
sources: [33, 47, 61, 67, 69, 75, 76, 117]
---

Each of these cost somebody hours. Read it once, and come back when something makes no sense.

## Nuxt and the browser

- Checks before a page also run when only the part after `?` changes, for example when an event is opened. Work that is not needed then must stop early.
- Netlify serves every page with a slash at the end. A link without it goes through a redirect, and search engines count that.
- New scripts, images or connections to another site are blocked until they are named in `public/_headers`. Local development does not show this, the built site does.

## Google

- A repeating meeting arrives as many separate events. Each day a new one comes into view, and it is not news.
- When a whole series moves, its dates get new ids.
- An event missing in the answer is not always cancelled. It may only be outside the days we asked for.

## Database

- A new table gives no rights to anybody. The migration has to grant them.
- A new kind of notification must be added to the check of the table first. Otherwise the insert fails, and with it the whole sync.

## Tools

- The browser tests on GitHub are tied to one version of Ubuntu, because the test browser did not support the newest one.
- After local copies of the project were made inside its folder, the development server ran out of open files. Keep them beside it.

## The floating toolbar of the editor

Tiptap's `BubbleMenu` takes its element out of the page. If it has a `v-if` itself, Vue later looks for a parent that is gone, and the whole panel stops reacting (`insertBefore` of null). Put the condition on an element around it.
