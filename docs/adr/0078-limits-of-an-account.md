# ADR-0078: Account limits

Date: 2026-12-06. Status: accepted. Builds on [ADR-0074](0074-multi-user-accounts-and-isolation.md).

## Context

After M3, only shared AI keys have per-account limits. Storage quotas cover files installation-wide, queues are
FIFO across accounts, scheduler transactions cover everyone and request frequency is unrestricted.

## Decision

### Where limits live

- Limits are part of the rights document of an account (`rights.limits`, `rights.shared.monthlyTokens`), so profiles
  and invitations carry them and changing them is the same audited step-up action. A document written before reads with
  the defaults for what it lacks.
- The administrator has no limits and no row.
- Defaults of a new account: 1024 MiB of storage, files up to 20 MiB, 5 jobs, 2 unfinished background tasks, 2 answers
  written at once, 60 requests to the agent an hour, 200 web calls of the agent a day, 600 requests of the app and 30
  messages to the bot a minute, 120 network requests of modules a minute, and on shared keys 100 ₽ and 2 000 000 tokens
  a month. Upper bounds are those of the hub itself.
- The spending ceilings cover the keys of the administrator only. What an account spends on keys of its own is its own
  money and stays under its personal budget.
- Lowering a limit deletes and stops nothing; only what would add is refused.
- A used up limit refuses only what ran into it. Screens, reminders, deletion and export of own data do not depend on
  any of them.

### Shared keys

- The amount held for a running call is 10 ₽ (was 2 ₽) and 20 000 tokens. The check and the hold happen under a lock of
  the account. Tokens are a second ceiling with its own error; a call that names no tokens counts as 1000.

### Storage

- Counted: every version of every file with the trash, memory files, `module_kv`, `module_vault`, the storage of pages
  and the rows of module tables. Not counted: chat messages, logs, indexes and export archives, so that an account can
  always export what it keeps.
- A write that adds bytes holds its room in `storage_hold` under a lock of the account until its rows exist, so writes
  side by side cannot all fit into the last of it. A hold nobody released expires after 15 minutes.
- Removing, restoring from the trash and replacing a secret of the vault are never refused for room.
- Tables of modules are measured hourly by the worker, beside the scheduler cycle, connected as the role of each module
  with the user set, so row level security decides whose rows are summed. Their writes are not refused: a check on every
  statement of every module would need triggers in schemas the core does not own. They only leave less room for the rest.
- The quota of the installation (`ARTIFACT_QUOTA_GB`) now applies to the same sum, whichever of the two is less.

### How much at once and how often

- Jobs and background tasks are counted and created in one transaction under a lock of the account.
- Rates are fixed windows in Redis keyed by account, shared by all processes. Up to twice the limit can pass across the
  edge of a window; that is accepted for the simplicity of one counter.
- Sessions and tokens of an account spend the same requests. The bot answers the first update over the limit and stays
  silent for the rest of the window; stopping an answer is never refused.
- The `web` permission of a package is no way around the right of the account to the web: `ctx.http.fetch` of such a
  package, in a call for an account without the right, is refused. Every fetch in a call for an account counts against
  its network rate.
- A run waiting to ask its provider again holds no slot of the worker and does not count against its account, up to as
  many such runs again as the account may write at once (`agent_run.waiting`).

### Queues

- An account may have so many answers written at once and never all slots of the worker; further runs stay queued.
  Claims of one account are serialized, and due runs are redelivered in turns between accounts.
- The job and background task pollers rank waiting work by how much of the account already runs plus its place in its
  own queue, and one account never takes every slot while there are others.
- Notification delivery takes its batch in turns between accounts.
- The scheduler fires each account in a transaction of its own, four accounts side by side, up to 100 rows each. A
  failure of one rolls back that one alone.

### Row level security

Measured on PostgreSQL 18 on a development laptop, a schema of 50 accounts with 4000 rows each (200 000) and a child
table without `user_id` with three rows a parent (600 000), medians of planning plus execution:

| Query of a module | Without policies | Under policies |
|---|---|---|
| latest 50 rows of the account | 0.03 ms | 0.04 ms |
| one row by id | 0.02 ms | 0.02 ms |
| trigram search among own rows | 0.27 ms | 2.7 ms |
| children of 50 parents | 0.05 ms | 0.24 ms |
| count of own children by a join | 4.9 ms | 23 ms |
| bytes of own rows (measurement) | 0.75 ms | 1.0 ms |
| bytes of own children (measurement) | 41 ms | 117 ms |

- Tables with `user_id` cost next to nothing when an index leads with it.
- A trigram index is not used under a policy, since `ILIKE` is not leakproof: the search reads the account's own rows and
  grows with them, not with everybody's.
- A child table without `user_id` is checked row by row through its parent. A query that does not narrow it by an index
  reads everybody's children, so large child tables should carry `user_id`. The hourly measurement does exactly such a
  read once an account, which is why it runs beside the scheduler and not inside it.

## Consequences

- Fixed windows allow short bursts; a sliding window can replace the limiter without touching callers.
- Rights are read once more on every request of an account for its rate.
- Module data can pass the quota by what it writes between two counts, and past it as long as only module tables grow.
- Queues of voice, pictures, export, search questions, events and automations are still plain FIFO.
- A hostile isolated package can call the network without the ticket of a call, and then neither the web right nor the
  rate of an account applies. Packages are not a security boundary until OS isolation is available (ADR-0080).
