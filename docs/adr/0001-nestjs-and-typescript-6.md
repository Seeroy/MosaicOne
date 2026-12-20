# ADR-0001: NestJS 12 and TypeScript 6 for the backend

Status: accepted (2026-12-02).

## Context

The API and worker share a Zod–OpenAPI contract bridge, problem+json errors, transactional outbox and request context. Nest provides the lifecycle and dependency injection needed for both processes.

## Decision

- Use NestJS 12 for `api` and `worker`, Bun 1.4 and TypeScript 6 strict until `@nestjs/swagger` and hey-api support TypeScript 7.
- Share contracts, errors, outbox and config in `packages/core`, compiler settings in `packages/config`.
- Use relative tsconfig `extends`, `linker = "hoisted"` and the frozen workspace lockfile. Runtime containers retain dependencies needed to build modules (ADR-0007).
- Installable modules use the public SDK and JSON manifest (ADR-0009).

## Alternatives

Hono on Bun is lightweight but would require custom dependency injection, OpenAPI and lifecycle integration.
