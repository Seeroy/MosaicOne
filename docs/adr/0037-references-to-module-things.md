# ADR-0037: Module record references

- Status: accepted
- Date: 2026-12-03

## Context

A reminder can refer to records in any module. Its notification, calendar entry and Telegram message need a link
without core domain knowledge or cross-module table access.

## Decision

- A thing is `{ module, entity, id }`. Stored on a notification, a schedule or a calendar item it is
  `{ type: "<module id>/<entity>", id }`.
- A module says in `frontend.contributes.entityLinks` which of its screens shows an entity. The core only fills the id
  into that path; it never loads the thing. `ctx.modules.link` answers the same question for a module.
- `ctx.scheduler` accepts only references of that shape, so a module cannot forge the core's own types (`draft`,
  `job-result`), which carry buttons.
- Reminders offers `createFor` as an export. Calling it needs the usual dependency and `modules.call` grant.

## Alternatives

- A deep link string stored by the caller: it would go stale with every change of a screen, and any module could point
  a button anywhere.
- A registry of entities in the core: the core would learn domain words and keep copies of data it does not own.

## Consequences

A reference to a module that is off or removed simply has no link. A reference is navigation, not access: the screen it
leads to checks the owner like any other request.
