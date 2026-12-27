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

The demo uses a small database in the memory of the browser that answers like the real one. It runs in a closed frame and never talks to our server. Closing the page deletes everything.

- **On a computer:** the app is drawn at 1280 × 800 and made smaller to fit. Scrolling the page plays a tour, and a click takes over.
- **On a phone or tablet:** the app has the real size of the frame, so it shows its own phone layout. There is no tour. It opens on the home page, because one day of the calendar can be empty.

On a phone the demo reacts only after a tap on "Tap to try it", so scrolling past it never gets stuck. "Done" gives the page back. People who asked their browser to save data see a picture and a link.

## A day that is never empty

The fullest day of the invented week, with an overlap and a dentist, is always today, also on a weekend. On the home page of the demo it is always about 10:35, so there is a next meeting whenever somebody looks. The calendar shows the real time.

## The tour

Four steps and a last one that hands the app over: all accounts on one calendar, a note in a meeting, the home page, and what changed. The tour uses the real app: it opens the event, types the note and saves it. When a step plays again, it first deletes the note it wrote. Notes of the visitor are never touched.

The page around the frame and the app inside it talk only through a short list of allowed messages. One of them shows or hides an account.

## Why not screenshots or a test account

Screenshots get old, and a shared account would show what other visitors typed. This way the demo changes together with the app, and a test fails if it calls the real server.
