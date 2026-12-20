# ADR-0057: Module media calls and shared limits

Date: 2026-12-04. Status: accepted. Extends ADR-0044.

## Context

`ctx.ai` supports only chat, although the manifest permits `voice`. API and worker track in-flight token usage
separately, allowing concurrent calls to exceed daily limits.

## Decision

- `ctx.ai` gets `transcribe` (role `voice`), `describeImage` (role `vision`) and `generateImage` (role `image`).
  `permissions.ai.roles` names every role a module uses. They run in the core through the same checks, accounting and
  spare models as `complete`.
- Where a provider reports no tokens, the row of `ai_usage` carries the estimate made before the call, so these calls
  take of `dailyTokens` too.
- Pictures of modules and of the assistant share the daily limit of the `image` role.
- `generateImage` returns the bytes. Keeping them is a separate right, `ctx.artifacts`.
- What calls in flight will take is held in Redis, one sorted set per module (and one for pictures), each entry with a
  lease, so a killed process does not hold it for ever.
- Removing a module removes its spending limits and those of its automations.

## Consequences

The estimate of a recording is derived from its size and is rough. The assistant does not hold a picture in flight, so
a picture it is drawing can still let one module call pass the daily limit.
