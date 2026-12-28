---
kind: feature
state: draft
title: Feedback from people
words: [survey, rating, idea, complaint, report a problem, contact, opinion, stars, users wrote, messages from users, reviews, command, visitor, spam, landing form, without an account]
covers: [app/features/feedback/**, supabase/migrations/20261215130000_feedback.sql, supabase/migrations/20261228090000_visitor_ideas.sql, scripts/feedback-export.mjs]
relates: [platform.analytics]
sources: [74]
---

People can send an idea or a problem from Settings. A week after a Google account was connected, the dashboard also asks how it goes, at most once in 60 days after an answer or a dismissal.

## Rules

- At most five messages a day from one person.
- The app can only add feedback. Nobody can read it from the browser, not even the person who wrote it.
- The team reads it with `pnpm feedback:read`.

## Ideas from visitors

A visitor can leave an idea without an account. It goes to its own table, `visitor_ideas`, with the text and the time and nothing about the person. `pnpm feedback:read` shows these ideas together with the feedback.

Visitors can add an idea and can't read any. To keep spam small, the database takes at most 20 ideas an hour from all visitors together. We do not count by person, because that would mean storing network addresses. The price is that somebody can fill the hour for everyone else.
