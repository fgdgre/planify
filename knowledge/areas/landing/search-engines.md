---
kind: decision
state: draft
title: How search engines and AI find us
words: [seo, google ranking, sitemap, robots, crawler, prerender, server side rendering, meta description, llms.txt, indexed, noindex]
covers: [app/shared/lib/seo/**, nuxt.config.ts, public/_headers]
relates: [landing.pages, platform.public-pages]
sources: [61, 64, 69]
---

The public pages are built as complete HTML files. The app itself is drawn in the browser.

## Why two ways

An empty page that fills itself with a script is invisible to many crawlers and AI assistants. The public pages need to be read by them. The app is private and different for everybody, so there is nothing to prepare, and it must not be in a search engine at all.

## Rules

- Each public page has its own title, description and address, from one helper. The preview picture is the same for all.
- Addresses end with a slash everywhere, because that is how the pages are served. Another form costs a redirect.
- An unknown address answers with a real "not found".
- The app, the demo and the sign-in pages tell search engines to stay out.
- `llms.txt` describes Planify for AI assistants in plain text.
- Publishing stops if a public page has lost its heading or its own address.
