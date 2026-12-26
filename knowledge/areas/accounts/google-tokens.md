---
kind: guard
state: draft
title: Keys to Google accounts
words: [token, credentials, refresh token, steal google access, secret, oauth, what can planify see in google]
covers: [supabase/migrations/20261013000000_google_accounts_token_column_grants.sql, supabase/functions/_shared/google.ts, supabase/functions/google-oauth-start/**, supabase/functions/google-oauth-callback/**, supabase/functions/google-oauth-complete/**]
relates: [accounts.sign-in, assistants.access, calendar.google-sync]
sources: [32]
---

To load events, Planify holds a key for each connected Google account. This is the most sensitive data we have.

## Protections

- The keys never reach the browser. The database gives the app every column of an account except the keys, even for its owner.
- Assistants cannot read them.
- Only server functions use them, and each checks first that the account belongs to the person who asks.
- Disconnecting an account in Settings deletes its key and its events from Planify.
