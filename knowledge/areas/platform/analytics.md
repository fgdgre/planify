---
kind: feature
state: draft
title: What we measure
words: [tracking, cookies, statistics, privacy, amplitude, sentry, error reports, visitors, gdpr, personal data, spy, third parties, sell data, share data, monitor, what do you collect]
covers: [app/shared/lib/analytics/**, app/plugins/analytics.client.ts]
relates: [platform.feedback]
sources: [70, 71]
---

We count which pages and buttons are used and collect reports about errors, to see what works and what breaks. Amplitude receives the usage, Sentry the errors.

## What is never sent

Calendar events, text of notes, names and email addresses. A signed-in person is only an internal id.

## No cookies

The tools set no cookies and store nothing in the browser, and we ask them not to record the IP address.

## Off by default

Without their keys both tools do nothing. The demo and local development send nothing.
