# ADR-0071: Module secrets, chat files and category colors

Status: accepted (2026-12-05). Builds on [ADR-0027](0027-module-drafts-in-their-own-table.md),
[ADR-0039](0039-owner-grants-for-isolated-modules.md), [ADR-0041](0041-themes-of-the-owner.md) and
[ADR-0068](0068-package-styles.md).

## Context

Modules need to rotate their own credentials safely, retain specific conversation attachments without opening
the whole library, and distinguish UI categories using shared theme components.

## Decision

**Vault.** The permission `vault` opens `ctx.vault`: values per owner and module, sealed like other keys (AES-256-GCM
with a key id), in `module_vault`. A value carries a random revision. `refresh(userId, name, revision, renew)` is the
way to rotate: the core gives one caller a lease of 60 seconds on that revision with one conditional update, the module
runs `renew` in its own process, and the new value is written only over the same revision. The others wait and receive
the new value; a caller with an old revision receives the current one without renewing. A failed `renew` releases the
lease; a dead holder loses it by time. Names, not values, go to the audit log. Values are not exported, never enter
prompts, logs or MCP, are resealed on key rotation and deleted with the data of the module. At most 100 names per
module, 16 KB per value.

**Chat attachments.** The permission `attachments` is elevated, and an isolated module needs the owner's grant on top
(ADR-0039). A tool run called from a talk gets `ctx.attachments` of that run: `list()` and `keep(id)` over the files of
the owner's own messages in that part of that conversation, up to the message being answered or of its run. The core
decides which talk it is: the call carries a pass sealed by the core (15 minutes, bound to the module, the owner and the
talk), so a module cannot name another talk. `keep` writes a grant row (`module_attachment`) for that one file; from
then on `ctx.attachments.get` and `read` work for it anywhere, which covers a draft confirmed later, an automation and a
screen. Nothing else of the artifact library becomes visible, a file the owner deletes is gone for the module too, and
`release` drops the grant. `lookup` tools get no pass, and neither do calls from screens, scheduled runs of automations
and MCP. A string field of an entity marked `format: "attachment"` holds such an id: forms offer no editor for it, and
the card of a draft shows the name of the file.

**Series colours and components.** The theme has seven categorical tokens `--series-1` to `--series-7` in both looks,
without amber and orange (the accent and the warning own them). Their order was chosen with the validator of the
`dataviz` skill: lightness band, chroma, separation of neighbours for protanopia and deuteranopia and 3:1 on a card.
Owner and package themes may replace all seven (`series` in a palette of the theme tokens); without it the built-in ones
stay. `@mosaic/ui` gains `ProgressPill`, `PhotoHero`, `NumberPlate`, `DateRangeField` and `SwipeRow`. The pill is the
one place where a categorical colour tints the surface of a row, approved by the owner as a change of the guideline.

## Alternatives

- Writable `module_secret`: those are settings of the installation typed by the owner; mixing them with per-owner values
  written by code would let a module overwrite what the owner entered.
- A lock in Redis around the refresh: a lock alone does not stop a stale writer, the revision check is needed anyway,
  and the row can hold both.
- Running the refresh request in the core: the core would have to know every token protocol.
- Passing attachment ids in tool arguments and trusting them: the model, or the module, could name any artifact.
- Copying the bytes into the module schema: files would leave the storage, the backup rules and the trash of the
  owner.

## Consequences

- `renew` has to finish in 20 seconds. If a process dies between the answer of the service and the write, the token is
  lost and the owner links the account again; no design can close that gap from outside the service.
- A kept file stays in the artifact library, and deleting it there takes it from the record.
- As with every isolated module today, there is no OS sandbox: the permissions guard against mistakes and honest code,
  not against a hostile process of the same user.
- A module with more categories than seven folds the rest into "other" or labels them; colour is never the only mark.
