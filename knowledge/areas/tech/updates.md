---
kind: decision
state: draft
title: Keeping packages up to date
words: [new release of a dependency, take it right away, update dependencies, upgrade nuxt, upgrade vue, npm, pnpm, outdated, lockfile, renovate, dependabot, security advisory, malicious package, supply chain, major version]
covers: [package.json]
relates: [tech.map, tech.calendar-grid, platform.pipeline, platform.tests]
sources: [66, 109]
---

Updates of packages come together in one pull request. A security warning for something we ship is fixed at once.

## Order

1. Read the release notes of every new major version. Write down what must stay and why.
2. Update in small groups: tests and tools, Vue and Nuxt, the interface, the rest. Run all tests after each group.
3. Look at the built site, not only at the development version: public pages, demo, calendar, editor.
4. Compare how much a visitor of the landing page downloads, before and after. All tests can be green while the page became three times heavier.
5. One pull request for the update and nothing else in it, so it can be taken back as a whole.

## Rules

- Take only versions that are at least a week old, also for the packages they bring along: `pnpm install --config.minimumReleaseAge=10080`. A hacked package often gets noticed within days.
- In the pipeline packages may not run install scripts. Locally this depends on your pnpm.
- After many updates make a new lock file instead of repairing the old one. It gets rid of double versions.
- Remove a package nobody imports.
- The server functions name their own versions inside the files. An update of the app does not touch them.

## What stays behind on purpose

- **Schedule-X 3 and its Temporal package:** version 4 made dragging paid.
- **TypeScript 5:** version 7 is a new compiler, and the type check of Vue files depends on the inside of the compiler. Move when `vue-tsc` says that it supports it.
