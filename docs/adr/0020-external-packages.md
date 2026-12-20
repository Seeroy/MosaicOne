# ADR-0020: Built-in modules and external packages

Status: accepted (2026-12-02). Distribution details in [ADR-0085](0085-module-catalog-and-update-checks.md).

## Context

The platform must work independently of optional domain-specific modules. External packages also exercise the
public SDK and isolated runtime.

## Decision

- Built-in modules (`notes`, `tasks`, `reminders`) live in `modules/`, ship with the worker image and run as trusted code.
- External packages live in `mosaicone-modules`, are independently versioned and distributed as `.mosaicmod` archives. Use `templates/module` as the starting point.
- External packages use only `@mosaic/sdk` and `@mosaic/ui` from the core workspace, enforced by dependency rules. Other ordinary dependencies are declared in their own package manifest.
- External packages default to isolated `module-host` processes. The administrator must explicitly promote trust, with step-up when enabled.
- Built-ins never depend on external packages. External packages can call declared exports through required or optional dependencies (ADR-0040).
- Official packages are identified by signature fingerprint. Official status affects badges and usage statistics; the trust tier remains independently selected.

## Consequences

Packages can be installed, upgraded and removed independently of the core image. Isolated hosts add process and RPC overhead.
