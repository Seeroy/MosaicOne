# ADR-0004: Declarative UI schema rendered by the core

Status: accepted (2026-12-02), amended by ADR-0011 (modules may ship React components for screens and slots)

## Context

Web, Mini App, Telegram and MCP/voice need consistent rendering. Telegram Bot API 10.4 supports a 4 KB zlib
template, QuickJS without network and 1024 bytes of `chat_data`. Custom markup would require four renderers per
module.

## Decision

Modules describe views as a tree of nodes (`card`, `stat`, `list`, `row`, `table`, `kv`, `chart`, `meter`, `badge`,
`text`, `button`, `link`, `form`, `empty`, plus screen-only `page`, `tabs`, `board`, `calendar`, `split`,
`timeline`). The core renders it into four targets: `react` (`packages/ui`), `tg-widget` and `tg-rich`
(`packages/renderer`), and `text`. Every node defines how it degrades to `text`. Buttons carry actions that go
through the same write policy as agent tool calls. The node catalogue lives in `docs/module-sdk.md`.

## Consequences

- One look everywhere; a new node benefits all modules at once.
- Some screens will want custom UI. Built-in modules get no custom React components while the schema is enough;
  an exception needs its own ADR.
- Widget templates are generic per view kind and their size is checked in tests.

## Alternatives considered

- **Module-owned React components.** Faster for rich screens, but no Telegram targets and style drift.
