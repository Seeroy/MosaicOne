# ADR-0040: Optional module dependencies

- Status: accepted
- Date: 2026-12-03

## Context

Tasks call reminders through an export. A required dependency prevents installing tasks alone or removing
reminders later, even though reminders are optional to task management.

## Decision

- The manifest gains `optionalDependencies`, module id to version range. It grants `ctx.modules.call` together with the
  usual `permissions.modules.call` entry, and nothing else.
- The installer does not require an optional dependency and removing it is not blocked.
- A call of a module that is not active, or of an export it does not have, fails. The caller treats that as "the extra
  is not there": it hides the control and never fails the owner's own action because of it.
- The range documents which version has the exports; the missing export is what enforces it.

## Alternatives

- A hard dependency: simple, but couples two modules the owner may want apart.
- Events instead of a call: the caller would not know whether anyone listened, and could not show the reminders.
