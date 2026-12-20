# ADR-0011: Modules may ship React components for screens and slots

Status: accepted (2026-12-02). Amends ADR-0004.

## Context

ADR-0004 allows only declarative UI. Complex screens such as editors and statistics need React components
sharing the host UI kit.

## Decision

- Everything shown in chat, Telegram, MCP and Alice stays UI schema only.
- Full screens and slots in the web app and Mini App may be either UI schema or the module's own React components.
- Components are bundled ahead of time by `bun run pack` with `react`, `react-dom`, `@mosaic/sdk` and `@mosaic/ui`
  external, loaded by dynamic `import()` from the same origin, and receive the runtime through `window.Mosaic`.
- Each component is wrapped by the core in an ErrorBoundary and Suspense.
- Bundles may not ship global CSS, hard-coded colours, another React or another UI library, or call `fetch`
  directly; the module API client is limited to `/api/m/<slug>/*` and public core APIs. Violations fail the build
  for monorepo modules and produce a warning on install for third-party packages.
- The slot list is closed and versioned in the SDK.

## Consequences

- Rich module screens are possible without growing the schema for every case.
- A third-party bundle runs in the app window; a CSP and the scoped client reduce but do not remove that risk, which
  is why installing an unsigned package always shows a warning.
