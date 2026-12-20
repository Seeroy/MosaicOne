# ADR-0016: Central artifacts library

Status: accepted (2026-12-02); storage amended by [ADR-0053](0053-artifacts-live-in-s3.md)

## Context

Uploads, generated files, job digests and module exports need a shared library instead of being scattered across
chat messages.

## Decision

- Every uploaded or generated item is an `artifact` with versions (`artifact_version`), stored in S3, text indexed
  in `search_chunk`, linked to its origin (message, job run, module).
- Kinds: document (Markdown), html, code, table (CSV), diagram (Mermaid), image, audio, pdf, file.
- The agent gets `artifact_create`, `artifact_update`, `artifact_read`, `artifact_search`. Long structured output
  goes into an artifact with a card in chat. Create and update are reversible (undo restores the previous version),
  so no draft is needed.
- The web app shows artifacts in a side panel next to chat and in an "Artifacts" section with filters, search,
  versions and bulk actions. Telegram receives files or a Mini App button.
- HTML and SVG render only in `iframe sandbox="allow-scripts"` without `allow-same-origin` (opaque origin), via
  `srcdoc` with a CSP that blocks network, so the document has no access to cookies, storage or the app.
- No public links: artifacts can only be downloaded (original file, documents as `.md`, `.docx` or `.pdf`,
  HTML as `.html`, selections as zip). Amended 2026-12-02 by the owner.
- Storage quota (10 GB by default), 30-day trash, old versions collapsed to the last ten except pinned artifacts.
- Modules create artifacts through `ctx.artifacts`.

## Consequences

- Attachments, generated media and exports share one storage model and one viewer.
- No extra hostname is needed: isolation comes from the opaque-origin sandbox.
