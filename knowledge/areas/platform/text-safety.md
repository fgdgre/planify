---
kind: guard
state: draft
title: Text from strangers
words: [xss, cross site scripting, script, html, injection, sql injection, malicious link, csp, sanitise, description of invite]
covers: [app/shared/lib/html/sanitize.ts, app/shared/ui/textarea/SupaRichText.vue, public/_headers, scripts/csp-inline-hashes.mjs]
relates: [accounts.sign-in, assistants.access]
sources: [32, 65]
---

Anyone can send an invitation, so titles and descriptions of Google events are text from strangers and are shown inside our app.

## Protections

- Before such text is shown, everything except simple formatting and safe links is removed.
- Links open in a new tab and may only be web, mail or phone links.
- The browser is told to run only our own scripts and the check against bots from Cloudflare. Even if a harmful script got into a page, it would not run.
- Other sites cannot show Planify inside their pages.
- Notes written by an assistant are stored as text with a short list of allowed formatting.
- Values go to the database as values, never as part of a command. Search words are cleaned first.
