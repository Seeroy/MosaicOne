# ADR-0026: Default-deny API token scopes

Status: accepted, 2026-12-03.

## Context

Token restrictions applied only to `/m/:slug/*`; a module-scoped token could access core routes, including
conversations and memory. New routes were open by default unless they required step-up or a session.

## Decision

- A token holds rights per section (`api_token.permissions`: section to `read` or `write`) and, optionally, a list of
  modules it is limited to.
- Every route declares what it is for a token: `@TokenSection(id)` or `@SessionOnly()`. A route that declares neither
  is refused to tokens, and a test walks every route of the running application and fails on an undeclared one.
- Security, sign-in and sessions, tokens, provider keys and balances, privacy and onboarding, the secrets and settings
  of modules, managing packages, and the export and deletion of data are session only.
- A section that is a way into other data requires it. Chats need the same level on modules, memory, artifacts,
  calendar and jobs, because the agent reaches them and the token can approve its drafts. Jobs, notifications, the
  journal and the calendar require what they show.
- Sections that mix the data of every module cannot be held by a token limited to modules. Search, the module registry
  and the package list are filtered to its modules.
- The rules live in one table (`apps/api/src/auth/token-scope.ts`); the screen reads it from `GET /api/tokens/sections`.

## Consequences

- Nothing was released, so old tokens are narrowed rather than kept as they were: a token limited to modules gets those
  modules at its level and nothing of the core; an unlimited one gets every section at its level, the journal for reading.
- A new route needs a decision about tokens before the tests pass.
- Requests with a token still do not pass the write policy of the agent: what `write` allows happens at once. The screen
  says so.
- The buttons of module screens (`/api/module-actions`) and decisions on drafts are open to a token with `modules: write`:
  it can already write through the module routes, so a separate confirmation would add no protection.
