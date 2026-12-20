# ADR-0025: Built-in queue monitoring

Status: accepted, 2026-12-03.

## Context

Bull Board would add an Express router outside Nest guards, requiring separate auth, session rules and write
audit. Its UI also exposes job payloads and controls outside the design system.

## Decision

The api reads the BullMQ queues itself: `GET /api/logs/queues` finds them by their `bull:*:meta` keys and returns the
counts and the latest failures with a redacted reason. The tab "Queues" of the screen "Logs" renders that. It is read
only and shows no payloads.

## Consequences

- One authentication path and one look for every screen; no new dependency.
- No retry or delete from the interface. If that is ever needed, it is added as audited endpoints of our own.
