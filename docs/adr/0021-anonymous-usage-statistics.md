# ADR-0021: Anonymous usage statistics with a full opt-out in OOBE

Status: accepted (2026-12-02)

## Context

Self-hosted software often reports anonymous instance and feature statistics. MosaicOne needs usage data before
a wider release while protecting personal data and allowing the owner to opt out.

## Decision

- The core gets such a collector with these differences:
  - the instance id is a random UUID created at install, not `machineIdSync()`, so it does not identify the host;
  - a report is sent 10 minutes after OOBE completes and then once a day;
  - entity counts go in buckets, third-party packages only as a number, error stats only as code counts;
  - content, names, identifiers, money, keys and IPs are never part of a report.
- The OOBE has a mandatory "Statistics" step: "Send" (preselected) or "Send nothing". The step shows
  the exact JSON of the next report. Nothing is collected or sent before this choice.
- "Send nothing" disables the collector completely: no collection and no network requests. `MOSAIC_TELEMETRY=off`
  forces it off and locks the UI switch. The collector URL comes from `MOSAIC_TELEMETRY_URL`.
- Reports go through `guardedFetch`, failures are not retried; toggling is audited.

## Reporting

Official signed packages are reported by ID and version like built-ins (ADR-0020); third-party packages are counted only. Account counts use buckets: 1, 2–5, 6–20, 21–100, 100+ (ADR-0074).

The default production collector is `POST https://statscol.seeeroy.ru/save_mosaicone`, configurable through `MOSAIC_TELEMETRY_URL`. Development and tests do not contact the default collector. Reports carry no secret; the receiver validates and rate-limits them and treats counts as unverified. The setup choice and full opt-out apply to every report.
