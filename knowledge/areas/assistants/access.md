---
kind: guard
state: draft
title: What an assistant can reach
words: [hacker, malicious agent, stolen token, leak, permission, security of mcp, take over account, prompt injection, trick, evil invite]
covers: [supabase/migrations/20261222180000_assistant_access.sql, supabase/functions/_shared/assistant-token.ts, supabase/functions/_shared/google.ts, supabase/functions/mcp/**, tests/unit/assistant-table-rules.spec.ts]
relates: [assistants.changes, platform.row-rules, accounts.google-tokens]
sources: [95, 103]
---

An assistant gets the data of one person: the one who allowed it. It can never reach another account.

## What it can read

Events, notes and their links, the names and addresses of connected Google accounts, and preferences. Not the log, notifications, Telegram settings, feedback or the Google sign-in keys.

## How it is enforced

- Every request of an assistant carries a mark that it is one. Rules in the database use it on every table, so they also hold when somebody goes around our server.
- Reading needs a live connection. After "Disconnect" the same key stops working at once.
- Other server functions refuse assistants.
- The sign-in service does not let an assistant change the email, the password or other apps.
- A test fails when a new table does not say what assistants may do with it.

## What no rule can prevent

Titles and descriptions can be written by strangers. An invitation may hold a text that tries to give orders to the assistant. Our server tells every assistant to treat such text as information only, but following that is up to the assistant. This is why changing things is off by default.
