---
kind: feature
state: draft
title: Connecting an AI assistant
words: [claude, chatgpt, codex, cursor, mcp, connector, agent, integration, tools, ask questions about calendar]
covers: [supabase/functions/mcp/**, supabase/functions/_shared/assistant-server.ts, supabase/functions/_shared/assistant-tools.ts, app/features/integrations/assistants/**, app/pages/oauth/consent.vue]
relates: [assistants.access, assistants.changes]
sources: [95, 98, 107]
---

A person can let their own AI assistant read their Planify events and notes, and ask things like "what do I have tomorrow?". The assistant connects to the Planify server with MCP, an open standard for such tools.

## How it works

1. The person adds the server address from Settings to their assistant.
2. The assistant opens a sign-in page of Planify in the browser.
3. The page shows the name of the assistant, where it returns to and what it may read. A return address we do not know gets a warning.
4. After "Allow" the assistant can read. It can be disconnected in Settings at any time, and access ends at once.

## Why lists are short

Lists leave out event descriptions, because invitations often hold long texts and even passwords. The assistant reads one event in full only when it needs it.

## Why Planify has no AI of its own here

The person already has an assistant they trust and pay for. Planify gives it exact data, and the assistant does the thinking.
