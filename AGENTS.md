# Planify

`knowledge/` holds what the code can't tell: reasons, rules and decisions. Search it with one call:

- `node knowledge/kb.mjs find "<words>"` answers "why is it like this?" and "what must I not break?"
- `node knowledge/kb.mjs related <name>` lists what depends on a part, for example `table:notes`, `features/notes`, `function:mcp`

Ask it first when a task touches Google events, the database, access rights, dates, assistants or a package version, or when you are about to say that something is missing or a bad idea. Don't ask it for a small edit or to find a file: search the code. The code wins when they disagree.

When a change makes a text wrong, correct the text in the same pull request and leave its `checked` line alone. Never run `confirm`, only a person does that. How to write a text: `knowledge/README.md`.
