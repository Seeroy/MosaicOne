# ADR-0018: Hub memory as a folder of Markdown files

Status: accepted (2026-12-02). Replaces the planned `MemoryFact` model.

## Context

Sending up to 100 facts of 300 characters in every prompt wastes tokens and makes contradictions hard to manage.
Markdown files let the model organise and edit memory.

## Decision

- Memory is a tree of Markdown files under `memory/` (`about-me.md`, `preferences.md`, `people.md`, `routines.md`,
  `projects/<name>.md`, `modules/<slug>.md`), stored as `document` artifacts in a "Memory" collection with versions.
- The prompt always includes files marked "always in context" (about 3k tokens) and a table of contents of the rest;
  the agent reads other files on demand.
- Tools: `memory_list`, `memory_read`, `memory_search`, `memory_write` (full or patch), `memory_create`,
  `memory_delete`. Every change shows "Memory updated: <file>" with a diff and undo (version rollback).
- The owner edits the same files on the Memory screen. A module reads and writes only
  `memory/modules/<slug>.md`; access to shared files (`read` or `write`) is a separate `memory.shared` grant the
  owner gives per module, and every change is audited.
- `plain` chats and jobs without the "use memory" flag do not see memory.
- An optional nightly automation proposes merges and removals as a draft.

## Consequences

- Contradictions are fixed by editing one place instead of piling up facts.
- Memory is exportable and readable without the app.
- Facts from other assistants are imported into `memory/modules/<slug>.md` and `about-me.md`.
