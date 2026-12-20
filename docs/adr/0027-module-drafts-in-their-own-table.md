# ADR-0027: Separate module drafts

Status: accepted, 2026-12-03. How the owner is told and who may save a draft is changed by
[ADR-0084](0084-saving-drafts-of-modules-in-words.md).

## Context

Agent drafts are `tool_call` rows tied to conversation runs. Imports, syncs and module screen actions also need
drafts and write policy, without creating hidden chats or runs.

## Decision

- The core keeps them in `module_draft`: `kind` is `entity` (a payload of a registered entity) or `tool` (a write
  pressed on a module screen), `origin` is `module` or `screen`.
- A module creates, reads and withdraws drafts of its own entities through `ctx.drafts`. There is no call that saves
  one: `commit` runs only on the owner's request to the api. No permission is needed, since a draft writes nothing.
- A module has at most ten open drafts of at most 64 KB each, they expire in 14 days, and the owner is notified about
  the first open one only.
- A button of a module screen goes to `POST /api/module-actions`: reads run, reversible writes run and get the same
  ten-minute undo as in chat, every other write and every deletion is stored and waits for a decision on that input.
- The editor of a draft is derived from the entity's JSON Schema; what it cannot edit keeps its value. The payload is
  checked by the module's schema on creation, on every change and again before `commit`.
- A decision is claimed by one conditional update, so it happens once. A claim left behind by a dead process is shown as
  interrupted after two minutes and is never retried by itself: the write may have happened.

## Consequences

- Two places hold things that wait for the owner. The web shows both on the home screen and in the day panel.
- Telegram shows the card of a module draft with its own decision path outside a run ([ADR-0031](0031-telegram-messages-with-buttons-from-api.md)).
- Drafts are part of the data export (`drafts.json`) and go with the module's data or the whole account on deletion.
