# ADR-0039: Artifacts and AI providers of isolated modules need the owner's grant

Status: accepted, 2026-12-03. Replaces the "built-in and trusted only" rule of ADR-0022 and ADR-0016 for these two
rights.

## Context

Isolated hosts cannot use `ctx.artifacts` or `ctx.ai.providers` by default. Both need explicit per-module
permission because they access the library or control where model input and keys go.

## Decision

- Two permissions, `artifacts` and `aiProvider`, work for an isolated package only while a grant exists
  (`module_grant`). Installing gives none. Built-in and trusted packages are unchanged.
- The owner grants in Settings → Modules, from a signed-in session with a step-up, and takes it back without one. API
  tokens can do neither. Both are audited.
- The core reads the grant from the database on every call, so revoking works at once, with no restart or reinstall.
  A refused call answers `MODULE_GRANT_REQUIRED`.
- A grant covers what the owner saw: it is bound to the publisher key and, for a provider, to the hosts of
  `permissions.network`. An update signed otherwise or listing a new host drops it. Removing the package drops it.
- Artifacts: the module reaches only artifacts carrying its slug, never memory files or the rest of the library.
  Like its other data, they follow the slug. Bytes cross the socket as base64. Every call is a line of the audit log.
- AI providers: the host describes the provider as data and never receives a key.
  - The address is fixed by the definition and must be on a host of `permissions.network`; the owner cannot edit it.
  - Model calls are made by the core, and only to that origin, with redirects refused. They are counted in `ai_usage`
    with the run or job as the source, like any other.
  - `listModels` and `balance` run in the host step by step: the host asks for a request, the core makes it with the
    key added and hands the answer back with the key blanked out. Only `GET` and `HEAD`, so a hook cannot spend money.
  - `authHeaders`, `thinking` and `requestExtras` are evaluated once with a placeholder instead of the key.
    `guessModel` and `billing.read` are asked over RPC and fall back to "unknown". A `catalog` is not carried over.
  - Hook runs and refused requests are audited as `module.<slug>.ai.providers.<hook>` when made for the owner.

## Consequences

- A granted provider module still chooses the service that receives the key and the conversation. The grant dialog
  says so and lists the hosts; the isolation protects the key from the module's code, not from the address it declared.
- The redaction of echoed keys is a safety net, not a proof: a hostile service could return the key transformed.
- Like every call of an isolated host to the core, these work only while the worker runs.
