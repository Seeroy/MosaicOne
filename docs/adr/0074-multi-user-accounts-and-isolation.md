# ADR-0074: Multi-account isolation

Date: 2026-12-05. Status: accepted.

## Context

The hub supports invited accounts with these requirements:

- Registration is invitation-only, closed by default.
- AI keys: shared keys of the administrator with a mandatory limit, and keys of one's own by permission.
- Installing packages, trust, local MCP servers, scripts and modules written from a description are for the
  administrator only. A user may switch ready modules on and, by permission, connect remote MCP servers.
- Of another account the administrator sees costs, volumes and error codes only. No content and no "sign in as".
  What the administrator does to accounts and to the hub is kept in an audit of its own (`admin_audit_log`), and the
  account concerned sees the step in its own audit (M6).
- One bot for everybody. Sign-in through Telegram only; Yandex ID later, by linking it to an existing account.
- Shared data is needed in the first version.
- A new account starts with a small monthly cap in roubles on shared keys, 1 GB of storage and up to 5 jobs.

## Decision

### Accounts and roles

Every user-scoped query uses `userId` from the authenticated call context (AsyncLocalStorage).
Auth guards, Telegram handlers and job processors bind the context. Model inputs and `callback_data` never select the
actor. Return 404 for inaccessible records. User-scoped indexes and unique keys begin with `user_id`.

- `user.role` is `administrator` or `user`. There are no workspaces and no other roles; finer rights are per account
  switches added in M3.
- `OWNER_TELEGRAM_ID` only appoints the first administrator when there is none. Afterwards the database decides, a
  different value is logged and ignored, and nobody is switched off. A hub that lost the Telegram account is recovered
  by changing `telegram_id` of the administrator in the database.
- Accounts are created through the invitation and sign-in flow in ADR-0076.

### Installation and account

- A route of the api that changes or shows the installation is marked `@AdminOnly()` and answers others with
  `ADMIN_REQUIRED`: packages and their rights, trust and data, modules written by the agent, extensions (skills and MCP
  servers), the bot connection, the first-run wizard, anonymous statistics, queues, retention of the audit log, the
  encryption key, private addresses of AI providers.
- Agent tools that put code on the machine or run it (`module_*`, extensions, skills, MCP) are offered to the
  administrator's runs only. Remote MCP for other users requires permission as described in ADR-0077.
- `app_setting` keeps what belongs to the installation; what a person chose moved to `user_setting`. Settings of a
  module declare `scope`: `user` (default) is stored per account, `instance` is the administrator's. One value is never
  read in place of the other. Secrets the manifest only lists in `permissions.secrets` are per account.
- Every new table with data and every secret a person types carries `user_id`.
- The administrator reads the log of the installation, but of a record made for another account only that it happened:
  level, process, context, module and time. The same goes for failed jobs of queues. Crash and upgrade notices of
  modules go to administrators.

### The user of a module call

The core, not the module, decides whom a call works for. Every entry into module code (tools, views, routes,
automations, events, exports, search, briefs, calendar layers) runs bound to the user it was made for, and
`CoreGateway` refuses a call that names anybody else, or any user outside such an entry. For an isolated host the
binding crosses the process boundary as a ticket: the user, an expiry of 15 minutes and an HMAC over them and the module
slug with a key only the core holds. api and worker both call a host while only the worker answers it, so the ticket is
signed instead of remembered.

### Tables of modules: row level security

We chose Postgres row level security over a check in the SDK. A check in the SDK would have to rewrite Kysely queries
and would miss raw SQL, joins, subqueries and functions, which modules use; a policy holds for every statement whatever
wrote it.

- After every migration and at start, the core enables and forces RLS on each table of a module that holds rows of
  somebody: `user_id` equals the setting `mosaic.user_id`. A table without `user_id` that references such a table is
  visible through its parent; a table with neither stays shared reference data of the module.
- The pool of a module sets `mosaic.user_id` from the bound call on every connection it hands out. Outside a call it is
  empty and the tables show nothing.
- A migration runs with the force lifted inside its own transaction, so it may rewrite everybody's rows.

What it does not do: the module's role owns its tables, so code that wants to may set the variable or drop a policy.
RLS and the ticket guard against a faulty query, not against a hostile package; that is the boundary of M6 and the
reason only the administrator installs code. A database user of the core that is a superuser bypasses the policies, so
core queries over module tables filter by `user_id` themselves and set the variable for databases where it is not.

Costs: one more round trip per connection taken from the pool, and operators that are not leakproof (trigram search
among them) may lose index use under a policy. Neither shows at the size of a personal hub; it is to be measured before
M5. Tests of a package that use `startModuleDatabase` connect as a superuser and do not exercise the policies.

### Shared data

Sharing preserves these account-scoping rules:

- Every row keeps exactly one owner and `user_id` never changes. Sharing adds readers and writers, it moves nothing.
- The core keeps grants `(owner, grantee, module, kind, resource id, level read|write)` and knows no domain words. A
  module declares in its manifest which kinds can be shared: a name, the table and its key. Nothing is shared by
  default.
- The same policy generator extends: the core exposes grants through a read-only view, and the policy of a shareable table admits its own rows or granted ids, with writing only for `write`.
  Child tables follow their parent as they do now. A new row inside a shared container is stamped with the owner of the
  container.
- A query opts in: the SDK gives a helper for "mine and shared with me"; a query that filters by `user_id` keeps seeing
  only its own rows. Shared calendars use the same grant model.
- The call context stays the actor; whose data it is travels with the record. A write of the agent into data of another
  person always waits for a card, whatever the confirmation level, and is written to both audit logs.
- Revoking holds from the next call; deleting a record or an account deletes its grants. Export holds own rows only.
- Search, briefs, notifications and agent answers name the owner of what is not the reader's.

The detailed sharing contract is in [ADR-0079](0079-shared-data.md).

## Consequences

- One migration moves the single account to `administrator` and its settings and module settings to its own account.
- A module that keeps rows of users must have `user_id` in the table or a foreign key to a table that has it, and
  unique constraints that begin with it, or two accounts collide on rows they cannot see.
- A package that calls `ctx` outside a call of the core (a timer of its own, work in `activate`) with a user id is
  refused; scheduled work goes through automations, which run per user.
- `api/test/isolation.e2e.test.ts` walks every operation of the contract with a second account and fails when a new one
  is not classified.
- Registration, account rights, limits and deletion are described in ADR-0076, ADR-0077, ADR-0078 and ADR-0081; sandboxing in ADR-0080.
