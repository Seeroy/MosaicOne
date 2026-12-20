# ADR-0012: One main conversation plus separate chats

Status: accepted (2026-12-02)

## Context

The original single conversation serves all channels. The web also needs separate model chats without disrupting
Telegram’s main conversation.

## Decision

- `conversation.kind` is `main` (exactly one per user, mode always `hub`, shared by Telegram, Mini App, web and
  Alice) or `chat` (any number).
- A chat has its own model, reasoning level and mode: `hub` (memory, tools, module context), `memory` (memory and web
  search, no module tools) or `plain` (model only; no hub data is sent to the provider).
- Chats live in the web app and Mini App. In Telegram they map to topics in the bot's private chat if the Bot API
  supports it, otherwise to a `/chat` switch.
- The main conversation keeps recent messages plus compressed summaries; chats send their full history up to the
  model's context limit.
- Each answer shows tokens and cost; chats get titles from the `fast` role, search, pinning, archive and export.

## Amendment (2026-12-02)

- The only answer-level action in chats is "Regenerate" for the last answer (same or another model, previous
  variants stay browsable). No message editing, branching or model comparison.
- Projects, as in Claude: a project has an instruction, default model and mode, attached artifacts as a knowledge
  base and its own memory file `memory/projects/<name>.md`. Chats inside a project inherit them; the main
  conversation never belongs to a project.

## Consequences

- Cost tracking and audit carry a conversation reference so spending can be split by main conversation and chats.
- `plain` mode is the only place where the agent deliberately ignores memory.

## Amendment (2026-12-04)

- The Bot API does have topics in the private chat. Chat projects use them
  ([ADR-0061](0061-project-records-and-telegram-topics.md)); a chat outside projects stays behind `/new` and `/main`.

