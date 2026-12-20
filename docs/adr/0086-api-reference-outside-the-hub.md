# ADR-0086: Static API reference

Date: 2026-12-07. Status: accepted.

## Context

API users need route documentation. The Zod-generated `packages/api-client/openapi.json` is committed and
checked by CI. Serving it from production adds maintenance and exposure.

## Decisions

**The hub serves neither the reference nor the document**, with a session or without one.

**"API documentation" in Settings → API keys opens [rest.wiki](https://rest.wiki)**, a viewer that reads the document of
the `main` branch from GitHub in the browser. The link carries no referrer, so the viewer does not learn the address of
the hub.

## Consequences

- The reference describes `main`, which may be ahead of the version that is running.
- The link works once the repository is public.
- The interface calls the keys "API keys"; the table, the routes and the error codes keep the word token.
- Routes of modules are not in the document, as they are not in the contract of the core.
