# Planify knowledge

One place that explains Planify: what it does, why it was built this way and what protects the data. It is written for new developers, for people who do not code and for AI agents. All of them read the same original text.

## Use it

| Command | What it does |
|---|---|
| `pnpm kb find <question>` | The sections that answer it, in the original words, with their state and source |
| `pnpm kb read <name>` | One text in full, for example `notes.links` |
| `pnpm kb related <name>` | What it depends on. Works for texts and for code: `table:notes`, `features/notes`, `function:mcp` |
| `pnpm kb list` | All texts and their states |
| `pnpm kb check` | Mistakes, and texts whose code has changed |
| `pnpm kb confirm <name>` | Marks a text as right for the code as it is now. Only a person does this, after reading it |
| `pnpm kb site` | Builds a page in `knowledge/.site/`: a map first, then all texts. A click on the map jumps to the text and marks it. "Code" shows how the parts of the code depend on each other |

`find` compares words, not meaning. When it is sure, it returns the text. When it is not, it says so and lists all titles, so the person or the agent can pick. It never summarises.

## Write a text

One file explains one thing. It lives in the folder of its product area, and its name comes from its place: `areas/notes/links.md` is `notes.links`.

```
---
kind: feature            product, feature, decision, guard or term
state: draft             draft, current or replaced
title: Notes and events
words: [connect note]    words people really use that are not in the text
covers: [app/features/notes/**]
relates: [notes.restore]
sources: [63]            pull requests
---
```

- Say what it does and why. What the code already says is read from the code, see `related`.
- Use short sections with `##`. Search returns one section, so each has to make sense alone.
- Use the names from `product/names.md`.
- This repository is public. Describe protections that work. Never write down keys, open weak spots or private plans.

## States

A new text is a **draft**. After a person has read and confirmed it, it is **current**, and `checked` remembers how the covered code looked. When that code changes, the text **needs a check** by itself. A text that is no longer true is **replaced** and points to the newer one.

An agent may write a draft or propose a correction. It never confirms.

## Questions

`questions.json` holds real questions and the text that answers each. An empty list means that no text answers it. Add a question whenever somebody did not find something. A test keeps the search good enough.

## The page

It is one file that works without a server. [Cytoscape.js](https://js.cytoscape.org) draws the map; it needs no other packages and its version is fixed. `tools/layout.mjs` decides where everything stands, so the map looks the same every time.

## If it grows

Texts refer to each other by name, never by path, and every area is a folder of its own. If a part of Planify moves to its own repository, its folder moves with it.
