---
kind: guard
state: draft
title: Signing in
words: [captcha, turnstile, bot, robot, verify you are human, brute force, login, password, hacker steals account, reset, forgot, google sign-in, session, account takeover, redirect, do not remember password, locked out, email exists, enumeration]
covers: [app/features/auth/**, app/shared/lib/safe-redirect.ts, supabase/functions/_shared/oauth-state.ts, app/pages/login.vue, app/pages/signup.vue, app/pages/confirm.vue, app/pages/forgot-password.vue, app/pages/reset-password.vue]
relates: [platform.text-safety, accounts.google-tokens]
sources: [65, 113]
---

People sign in with an email and password or with Google. Supabase Auth checks them. The page sends a password straight to it, and our own tables and server functions never receive one.

## Protections

- A new password needs at least 8 characters with a letter and a number or special character.
- The page for a new password works only with a fresh link from the email, not with any open session.
- "Forgot password" answers the same for known and unknown addresses, so it does not reveal who has an account.
- After signing in, people can be sent only to a page of Planify, never to another site.

## The check against bots

Signing in with a password, signing up and asking for a new password use Cloudflare Turnstile. It works in the background and shows a checkbox only when it is not sure. Supabase checks the answer, so leaving out our page does not help. Signing in with Google does not need it.

A local copy of the app needs the public key of the check in `.env` as `NUXT_PUBLIC_TURNSTILE_SITE_KEY`. Without it, signing in with a password is refused.

## Connecting a Google calendar is a separate step

It has its own signed request that belongs to one person and expires after 10 minutes. If somebody is tricked into finishing the request of another person, it is refused.
