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

## Why not screenshots or a test account

Screenshots get old, and a shared account would show what other visitors typed. This way the demo changes together with the app, and a test fails if it calls the real server.
