---
kind: decision
state: draft
title: The demo on the landing page
words: [try without account, sample data, tour, fake database, landing, example calendar]
covers: [app/shared/api/demo/**, app/features/demo-tour/**, app/pages/demo/**]
relates: [product.planify]
sources: [38]
---

Visitors can try the real app on the landing page without an account. It is the same code with invented data.

## How it works

The demo uses a small database in the memory of the browser that answers like the real one. It runs in a closed frame, on a phone as a page of its own, and never talks to our server. Closing the page deletes everything.

## Why not screenshots or a test account

Screenshots get old, and a shared account would show what other visitors typed. This way the demo changes together with the app, and a test fails if it calls the real server.
