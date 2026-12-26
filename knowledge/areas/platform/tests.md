---
kind: decision
state: draft
title: How we test
words: [unit test, e2e, playwright, vitest, deno, quality, how do i run tests, before push]
covers: [vitest.config.ts, playwright.config.ts, tests/e2e/**]
relates: [platform.pipeline, platform.demo]
sources: [47]
---

Three kinds of tests run before every merge, together with a check of the types.

## The kinds

- **Unit tests** (`pnpm test`): rules, forms and calculations, without a browser. Some guard the project itself: the order of layers, the pipeline, these texts.
- **Tests of server functions** (Deno): the functions for Google, Telegram and assistants.
- **Browser tests:** `pnpm test:e2e` uses the development version. `pnpm test:e2e:prod` and GitHub test the built site as visitors get it, with its real security headers.

## Rules

- First a test that fails, then the code. A test that never failed proves nothing.
- Browser tests use the demo, the public pages and the sign-in pages, so they need no account. The test of the demo fails if it calls the real server.
- Rules in the database are tried on a local copy, never on the live one.
