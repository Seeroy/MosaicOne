# ADR-0042: Optional two-factor authentication

Date: 2026-12-04. Status: accepted.

## Context

Mandatory TOTP for dangerous actions blocks package installation, export and data deletion for owners who never
enabled it.

## Decision

The step-up applies only when the second factor is on. With it off, dangerous routes need the browser session alone.
API tokens stay refused on them either way. Turning the factor on brings the ten-minute step-up back unchanged.

## Consequences

Whoever holds an open session of a hub without the second factor can export and delete data, install and trust
modules, make tokens and read the encryption key. The wizard and Settings → Security say so; the choice and its risk
are the owner's.
