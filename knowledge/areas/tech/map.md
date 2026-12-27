---
kind: feature
state: draft
title: What we build with
words: [tech map, stack, libraries, dependencies, frameworks, which library, tools, technologies, npm packages, tech radar]
covers: [package.json, app/shared/ui/**, app/shared/lib/**]
relates: [platform.overview, platform.layers, tech.updates, tech.calendar-grid]
sources: [43]
---

The exact versions are in `package.json`.

## In the browser

- **Vue and Nuxt:** the app and the public pages
- **Pinia:** data that several parts of the app share, such as events and accounts
- **VueUse:** small helpers for the browser, such as listeners and saved drafts
- **Tailwind CSS:** most styling
- **Reka UI and Tailwind Variants:** behaviour and variants of our own interface parts
- **Nuxt Icon:** icons, built into the site
- **Schedule-X:** the calendar grid
- **Tiptap:** the editor of notes
- **DOMPurify:** cleans text from strangers before it is shown
- **Zod:** checks data that comes in from forms and from the database
- **Temporal:** dates and time zones in the calendar
- **Chart.js:** the chart of the week on the home page

## Behind it

- **Supabase:** database, sign-in, live notifications and server functions
- **Deno:** runs the server functions, without the packages of the app
- **Netlify:** serves the finished files
- **Amplitude and Sentry:** usage and errors, off without a key

## For our work

- **Vitest, Playwright and Deno tests:** see how we test
- **Cytoscape.js:** draws the map of this knowledge base

## Before adding a library

Ask what it saves, whether the browser or a library we already have can do it, how large it is, how many other packages it brings and what happens when it becomes paid.
