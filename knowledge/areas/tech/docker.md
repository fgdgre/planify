---
kind: decision
state: draft
title: Starting the project with Docker
words: [local setup, how to run, install, new computer, first start, docker compose, container, onboarding a developer, local database, test user, demo login, node version, port 3000 busy, another device]
covers: [.github/workflows/docker.yml, supabase/migrations/20261001000000_first_tables.sql, package.json]
relates: [platform.overview, platform.database-changes, platform.tests, tech.updates]
---

`docker compose up` starts the app, a database of its own and example data. Nothing else has to be installed, and no key is needed.

## Commands

- **Start:** `docker compose up`, then `http://localhost:3000`. Sign in as `demo@planify.local` with `planify-demo-1`.
- **Another port:** `PLANIFY_PORT=3010 docker compose up`
- **All tests:** `docker compose run --rm tests`
- **The finished site with its real security headers:** `docker compose up site`, then `http://localhost:4173`
- **Start again with an empty database:** `docker compose down --volumes`

## What runs

The app, the database, sign-in, the data service, live notifications, server functions and a small gateway in front of them. These are the same programs Supabase uses. A step called `migrate` builds the database from our migrations and adds the example data.

## It never touches the live system

- The keys in `compose.yaml` are made up and open only the local database.
- The file `.env`, which may point to the live system, is not used by the app in Docker.
- The jobs of the database call an address stored in the database. The first step sets it to the local one, and the start stops when it is anything else.

## What is off

Google, Telegram, the captcha and analytics, because they need real keys. Accounts of the example person are only for show. To try Google, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` for a test project of your own.

## Why our own compose file

The Supabase tools start the same containers, but they are one more program to install and a second command. The price is that we update the versions of the containers ourselves.
