---
kind: guard
state: draft
title: Signing in
words: [captcha, turnstile, bot, robot, verify you are human, brute force, login, password, hacker steals account, reset, forgot, google sign-in, session, account takeover, redirect, do not remember password, locked out, email exists, enumeration, change email, new address, left the company, remove google account, unlink]
covers: [app/features/auth/**, app/shared/lib/safe-redirect.ts, supabase/functions/_shared/oauth-state.ts, app/pages/login.vue, app/pages/signup.vue, app/pages/confirm.vue, app/pages/forgot-password.vue, app/pages/reset-password.vue, supabase/migrations/20261228170000_profile_email.sql]
relates: [platform.text-safety, accounts.google-tokens]
sources: [65, 113]
---

People sign in with an email and password or with Google. Supabase Auth checks them. The page sends a password straight to it, and our own tables and server functions never receive one.

## Protections

- A new password needs at least 8 characters with a letter and a number or special character.
- The page for a new password works only with a fresh link from the email, not with any open session.
- "Forgot password" answers the same for known and unknown addresses, so it does not reveal who has an account.
- After signing in, people can be sent only to a page of Planify, never to another site.

## Changing the email

It is in Settings under "Account". The old and the new address each get a link, and the change happens only when both were opened. So a computer that somebody left open is not enough to take over an account. Events, notes and settings stay, because they belong to the account and not to the address.

After the change, signing in with a Google account of the new address leads to the same Planify account.

## Removing an old Google sign-in

The Google account used before can still sign in after the email has changed. That matters for somebody who leaves a company, because the company controls that account. "Ways to sign in" in Settings lists everything that opens the account and can remove it. The other devices are signed out at the same time.

It is not offered for a Google account with the same address as the Planify account: Supabase would connect it again at the next sign-in. The only way to sign in can't be removed either.

This needs "Allow manual linking" in the sign-in settings of Supabase.

## The check against bots

Signing in with a password, signing up and asking for a new password use Cloudflare Turnstile. It works in the background and shows a checkbox only when it is not sure. Supabase checks the answer, so leaving out our page does not help. Signing in with Google does not need it.

A local copy of the app needs the public key of the check in `.env` as `NUXT_PUBLIC_TURNSTILE_SITE_KEY`. Without it, signing in with a password is refused.

## Connecting a Google calendar is a separate step

It has its own signed request that belongs to one person and expires after 10 minutes. If somebody is tricked into finishing the request of another person, it is refused.
