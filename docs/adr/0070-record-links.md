# ADR-0070: Links between records

Status: accepted (2026-12-05). Builds on [ADR-0037](0037-references-to-module-things.md).

## Context

Users need links between records in different modules. Existing references are one-way and module-defined. The
core cannot read module tables or assume domain concepts; isolated modules run separately.

## Decision

- A record is the reference of ADR-0037, `{ type: "<module id>/<entity>", id }`. There is no second notion of a record.
- The core keeps links in `record_link`: the owner and the two references, stored in one fixed order, unique per pair.
  A link has no direction, no kind and no text of its own. At most 100 links per record.
- A module offers a kind with `ctx.links.register({ entity, title, icon, resolve, search })`. `entity` must also be in
  `frontend.contributes.entityLinks`, which stays the only source of the screen of a record. The call needs no right:
  the module reads its own tables for the owner the core names. A host describes its kinds and answers both calls over
  RPC; the core bounds the answers and waits three seconds.
- To link, both records must resolve for the owner. A record that does not exist and a record of somebody else are the
  same `NOT_FOUND`.
- The core copies no titles. A linked record is resolved when it is shown and has one of three states: `ok`, `gone`
  (the module answers without it) or `unavailable` (the module is off, removed or silent). Deleting a record does not
  delete its links, so an undone deletion brings them back. Removing a module with its data, or deleting the data of a
  module, deletes the links of its records.
- The "Linked" block is drawn by the core. A module places `RelatedRecords({ entity, id })` of `@mosaic/sdk/frontend`
  into the card of a saved record; the component is handed in by the module host, so a bundle holds no copy of it and
  needs no routes of its own. Its markup uses only `@mosaic/ui`, whose classes every package sheet carries (ADR-0068).
- The agent has three tools of the core in the group `links` (ADR-0069): `links_list` (read, every run),
  `links_add` and `links_remove` (write, reversible). As with the calendar, a scheduled job only reads; a background
  task and an attended run may propose changes under the write policy. The input schema lists the types the installed
  modules offer, so no domain word lives in the core.
- The same service answers the REST API (`/api/links`), where a token limited to some modules sees only their records.

## Alternatives

- A table of links in every module, joined through events: each pair of modules would have to know each other, and an
  isolated package could not take part without rights to call others.
- A core registry of records with copied titles: it would go stale and would make the core the owner of module data.
- A slot filled by other modules (`entity.panel`): each module would draw its own idea of the block, and the links would
  still need a place to live.
- Deleting links when a record is deleted: it needs an event from every module and loses the links on "Undo".

## Consequences

- Showing a card asks every module that has a record linked to it; a slow module costs only its own rows.
- Links of a record deleted for good stay until the owner removes them.
- A module cannot yet read or create links from its own code (`ctx.refs` pending implementation); features that need this, such
  as the tasks of a lesson counted inside a package, come with it.
- Open screens are not told when the agent changes links; the block reads them again whenever a card is opened.
- Cards of the agent and "Undo" run in `api`, as every other tool of the core does.
