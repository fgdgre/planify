---
kind: feature
state: draft
title: Feedback from people
words: [survey, rating, idea, complaint, report a problem, contact, opinion, stars, users wrote, messages from users, reviews, command]
covers: [app/features/feedback/**, supabase/migrations/20261215130000_feedback.sql, scripts/feedback-export.mjs]
relates: [platform.analytics]
sources: [74]
---

People can send an idea or a problem from Settings. A week after a Google account was connected, the dashboard also asks how it goes, at most once in 60 days after an answer or a dismissal.

## Rules

- At most five messages a day from one person.
- The app can only add feedback. Nobody can read it from the browser, not even the person who wrote it.
- The team reads it with `pnpm feedback:read`.
