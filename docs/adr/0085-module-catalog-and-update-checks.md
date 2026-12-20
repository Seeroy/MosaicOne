# ADR-0085: Module catalog and update checks

Date: 2026-12-07. Status: accepted. Builds on [ADR-0020](0020-external-packages.md).

## Context

The hub needs a package catalog and update notifications without installing code automatically.

## Decision

- External packages live in `mosaicone-modules`, are independently versioned and build against a pinned core commit. The hub retains the template.
- GitHub Pages serves static `index.json` and packages alongside it, using `@mosaic/module-pack/catalog`. Verify package SHA-256 and restrict downloads to the index location. Releases archive packages; their redirects are rejected by `guardedFetch`.
- Downloads follow the ordinary install dialog with signature, permissions, administrator approval and optional step-up. Required dependencies join the same batch if available. Updates are manual.
- Worker checks the catalog and hub releases daily and when Settings opens after six hours. No instance data is sent. Show each version notice once to administrators and retain the Settings badge until updated. Removed catalog entries are critical notices; installed modules remain enabled.
- Cache the last successful response in the database with a stale indication on failure. `UPDATE_CHECKS=off` disables checks. `MODULE_CATALOG_URL` may point to a server-configured private address.

## Consequences

The official catalog accepts only the author's packages until module sandboxing is available. Catalog hosting and signing keys remain separate; official status requires a known signature fingerprint. The pinned core commit and `engines.mosaic` describe compatibility.
