---
kind: decision
state: draft
title: What we decided against
words: [splitting the backend, own repo, own node service, alternatives, considered, why not, rejected ideas, own server, microservices, quartz, vector search, embeddings, cloudflare, separate repository, websocket, rate limit]
covers: [scripts/db-types.sh, supabase/functions/google-sync-all/index.ts]
relates: [platform.overview, tech.data-access, tech.calendar-grid, assistants.changes, calendar.no-google-writes]
sources: [43, 103, 109, 114]
---

An idea that was turned down comes back after some months. This list saves the second discussion. A changed reason is a good argument to open it again.

## Architecture

- **An own server between app and database.** The rules in the database protect the data, so it would only be one more thing to run.
- **An own websocket for events.** Supabase already has one. The slow part is loading from Google, not telling the browser. An idea for later is to let Google call us when a calendar changes.
- **Several repositories.** A change to the code and to its explanation should travel in one pull request. An area can move to its own repository later.

## Assistants

- **A daily limit for changes.** One wrong deletion is enough to do harm. A log with restore solves the real problem.

## Knowledge base

- **Summaries written by AI.** Every retelling loses something. Search returns the original words.
- **Search by meaning (vectors).** It needs a model and an index that must be kept in step. Comparing words finds about four of five new questions. Think again when real questions fail often.
- **Quartz for the pages.** It brings a large set of packages, and its look did not fit. Our page is one file that opens without a server.
- **A graph library with many packages.** Cytoscape.js brings none.

## Pipeline

- **Comparing the types with the live database on GitHub.** It needed a key to the whole account, and pull requests could reach it.
