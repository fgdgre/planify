---
kind: decision
state: draft
title: Changing the database
words: [migration, schema, supabase push, types, deploy order, how to add a column, sequence, prod, production, ship, changed a table, rollout, breaking change]
covers: [scripts/db-types.sh, .husky/pre-push]
relates: [platform.row-rules, platform.pipeline, tech.docker]
sources: [109, 111]
---

Every change to the database is a migration in the repository. Nothing is changed by hand in the dashboard.

## Order

1. Write the migration so that the app that is live now keeps working with it.
2. Open the pull request.
3. Apply it with `pnpm db:push`. This also updates the types.
4. Deploy the server functions that need it.
5. Merge.

## From zero

The migrations build the whole database from an empty one. The first of them, `first_tables`, was written later for tables that are older than our migrations. On the live database it only counts as done, it never ran there. GitHub builds the database from zero whenever a migration changes.

## Why the types are not checked on GitHub

The check needed a key to the whole Supabase account, and pull requests could reach it. Now the types are compared with the live database on our own computers before every push. A difference is only a warning, because a branch with a new migration differs on purpose.
