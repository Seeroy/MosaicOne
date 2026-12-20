# ADR-0066: Telegram rich messages and tool confirmations

Status: accepted (2026-12-04)

## Context

Telegram shows technical tool names and JSON input, loses headings and tables in conversion, and runs reversible
changes before review.

## Decision

- **Every tool has a label** in ru and en, required by the SDK and the core, and may build a short `summary` from its
  input. The title of a call is worded once, before the call runs, and stored with it, so the bot, the web, jobs and
  background tasks show the same words and a deleted record keeps its name. A module summary is bounded in time; when
  it fails, the label with a plain field of the input stands in. MCP tools take the title the server gives them.
- **The final answer is a rich message** built from the markdown of the model. Rich markdown also reads HTML tags,
  media and formulas, so `<`, image syntax and `$` outside code are neutralised: words of a model or of a page it read
  must not add a button, load a remote image or restyle the message.
- **Cards, views and briefs are rich blocks**, not markdown, so data of the owner or of somebody else is never parsed.
- **Plain HTML stays as the fallback** when Telegram refuses a rich message, split into messages as before.
- **"Ask before any write"** is a setting of the owner. At the "ask" level it puts a card in front of reversible and
  unconfirmed MCP writes too. It never loosens anything. The raised levels of ADR-0047 are an explicit choice for one
  conversation and do not follow it. A client with an API token cannot change it.
- **One rule for emoji** in service messages, written in the guidelines.

## Consequences

- A tool without a label does not load; packages have to add labels.
- How rich markdown treats entities, and how headings and tables look, can only be confirmed with a live bot; the
  checks are pending implementation.
