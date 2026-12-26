---
kind: decision
state: draft
title: Public pages do not touch the session
words: [cookie, visitor, landing speed, signed in, middleware, route guard, redirect to login, which pages need login]
covers: [app/middleware/**, app/shared/api/supabase/client.ts, app/entities/user/**]
relates: [accounts.sign-in, platform.demo, landing.search-engines]
sources: [37]
---

Somebody who only reads the landing page has no reason to be checked. On public pages Planify does not look at the session and does not open a connection to the database.

## Three kinds of pages

- **Public:** landing, guides, legal pages and the demo. No session is read.
- **Sign-in pages:** a person who is already signed in goes straight to the app, except on the page for a new password.
- **The app:** without a session the person goes to the sign-in page and comes back afterwards to the page they wanted.

## Not a protection

These checks only make the app pleasant to use. The data is protected by the rules in the database.
