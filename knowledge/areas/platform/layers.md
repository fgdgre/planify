---
kind: decision
state: draft
title: How the code is organised
words: [layers, order of layers, architecture, folders, structure, feature sliced design, fsd, import rules, where to put a file, widgets, entities]
covers: [tests/unit/architecture.spec.ts]
sources: [43]
---

The app follows Feature-Sliced Design. The code is split by meaning, not by file type.

## Layers

`shared` → `entities` → `features` → `widgets` → `pages`. A layer may import only from layers to its left.

- **shared:** tools and interface parts that know nothing about Planify
- **entities:** the things we work with, such as an event or a Google account
- **features:** what a person can do, such as writing notes
- **widgets:** larger blocks made of several features, such as the calendar page

## Rules

- A feature never imports another feature. When two are needed together, a widget joins them.
- Other parts are imported through their `index.ts` only. `shared` and the plugins are the exceptions.
- A test checks both rules.
