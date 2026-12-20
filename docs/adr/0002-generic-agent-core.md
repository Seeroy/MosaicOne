# ADR-0002: Generic agent core, domains in modules

Status: accepted (2026-12-02).

## Context

All modules need the same agent capabilities: confirmed drafts, memory, provider adapters and billing,
streaming, views, forms, notifications and scheduling.

## Decision

- Implement shared agent capabilities in `packages/ai`, `agent`, `telegram` and `renderer`.
- Keep domain logic in installable packages using the public SDK ([ADR-0020](0020-external-packages.md)).
- MosaicOne uses one Telegram bot for its accounts ([ADR-0074](0074-multi-user-accounts-and-isolation.md)).

## Consequences

Modules can be installed and removed without changing core domain logic. The same confirmation, rendering and delivery rules apply to all modules.
