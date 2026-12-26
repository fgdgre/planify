---
kind: guard
state: draft
title: Signing in
words: [login, password, hacker steals account, reset, forgot, google sign-in, session, account takeover, redirect, do not remember password, locked out, email exists, enumeration]
covers: [app/features/auth/**, app/shared/lib/safe-redirect.ts]
relates: [platform.text-safety, accounts.google-tokens]
sources: [65]
---

People sign in with an email and password or with Google. Supabase Auth checks them. The page sends a password straight to it, and our own tables and server functions never receive one.

## Protections

- A new password needs at least 8 characters with a letter and a number or special character.
- The page for a new password works only with a fresh link from the email, not with any open session.
- "Forgot password" answers the same for known and unknown addresses, so it does not reveal who has an account.
- After signing in, people can be sent only to a page of Planify, never to another site.

## Connecting a Google calendar is a separate step

It has its own signed request that belongs to one person and expires after 10 minutes. If somebody is tricked into finishing the request of another person, it is refused.
