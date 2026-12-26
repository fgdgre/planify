---
kind: guard
state: draft
title: Who can read which row
words: [rls, row level security, other user data, private, access, permissions, isolation, new table, grant, frontend, query directly, somebody else, records, other people, api, leak]
covers: [supabase/migrations/20261217130000_no_default_client_privileges.sql, supabase/migrations/20261217120000_trim_client_privileges.sql, supabase/migrations/20261212130000_tighten_client_write_access.sql]
relates: [assistants.access, platform.database-changes]
sources: [65, 75, 76, 111]
---

The browser talks to the database directly, so the database itself decides who may see what. The code of the app is not a protection.

## Two locks on every table

1. **Rights:** a table gives a role only the actions it needs. People who are not signed in have no rights on any table.
2. **Row rules:** a signed-in person sees and changes only rows with their own id.

## New tables and functions are closed

A new table or function gives no access until a migration grants it. Forgetting something makes a feature fail in testing instead of leaking data. When you add a table: turn on row rules, write them, grant only what is needed, and say what assistants may do.

## The private schema

Tables and helpers that no client needs live in the `private` schema, which the API does not serve.
