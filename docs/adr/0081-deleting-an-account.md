# ADR-0081: Export and deletion of an account

Date: 2026-12-06. Status: accepted. Builds on [ADR-0074](0074-multi-user-accounts-and-isolation.md).

## Context

Export and data reset keep the account and skip module tables scoped through a parent (`import_chunk` via
`import_job`). Account deletion must also remove grants in both directions. Data written into other users’
resources remains theirs under a neutral name (ADR-0074, ADR-0076, ADR-0079).

## Decisions

**Export** stays the queued job of `data_export` (202 with an id, built by the worker, downloadable for 24 hours with a
step-up code when the second factor is on). New: tables of modules without `user_id` are exported through their
parents with an explicit condition (`moduleScopes`), not only by the policies. The archive holds `shares.json`, never
secrets or keys, never a row of another account. Archives are in S3 under `exports/<user>/`, are no artifact and do
not count in the storage quota (ADR-0078).

**Deletion of one's own account** is `POST /api/account/delete`, a session only, with the second-factor step-up when it
is on and the typed word "delete" or "удалить". Deletion is immediate. The administrator deletes another account with
`POST /api/accounts/:id/delete`, the same machinery, typing the name of the account as the list shows it; a blocked
account can be deleted. Registration is not reopened or closed by it.

Order of the work (`AccountErasure`):

1. Guards. An administrator is never deleted by another one, and the last administrator cannot delete itself (checked
   again under a row lock in the transaction).
2. The way in is closed for good (the blocking steps), runs are told to stop and awaited for a few seconds.
3. Grants on both sides end (`endShares`), files go: artifacts and their bytes in S3, archives of exports, folders of
   drafts of modules and of extensions. Jobs of BullMQ queues that carry the account or name its runs are removed, and
   Redis keys named by its id.
4. One transaction: names of the account in the records of others are replaced, then rows of every `mod_*` schema
   (children before parents, tables without `user_id` through their parent), the core tables, and then every table
   found by the database itself that points at `user` or keeps a `user_id` (a table added later is not forgotten), then
   the account row and the ledger line. A foreign key violation from a run that wrote late repeats the transaction.
5. After it: modules are swept once more for late writes, the queues again, the menu button of the bot is taken back,
   open streams end.

**What stays.** `deleted_account`: that an account was, its role, when it was made and deleted, by whom (itself or the
id of the administrator) and counts of removed rows. No name, no Telegram id, no content. The administrator's own
audit line (`account.delete`, with `#xxxx` instead of a name) stays in the trail of the administrator.

**Others' records.** Share lines in other accounts' journals carry the id of the other person (`withId`, `byId`,
`ownerId`) next to the name. On deletion the name becomes "Deleted account" ("Удалённый аккаунт", by the language of the
reader), the id is dropped, notices of sharing in other accounts get the name replaced, and the administrator's trail
loses the name. Rows an editor wrote into somebody's list stay the owner's rows (they never carried the editor).

**Module data deletion.** There is no new hook in the SDK: the core deletes by schema, which also reaches schemas kept
after a package was removed with its data left. A module that keeps something outside its schema (a remote service) has
`ctx.vault` and the account's own settings, which go with the account; a module-owned remote copy is the module's matter.

## Consequences

- Backups older than the deletion keep the data until their retention ends; the screen says so.
- Notices and journals of other accounts keep what was told to them (a title of a list they once had access to); only the
  person's name and id are replaced.
- A running agent call that has not stopped by the wait may still fail with a missing account; it writes nothing.

The last administrator cannot be removed through the UI. Self-deletions are retained in the administrator audit ledger.
