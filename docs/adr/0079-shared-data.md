# ADR-0079: Shared data between accounts

Date: 2026-12-06. Status: accepted. Builds on [ADR-0074](0074-multi-user-accounts-and-isolation.md).

## Context

ADR-0074 establishes one immutable `user_id` per record, opt-in grants and caller identity as the actor. The core stays domain-neutral. Agent writes into another account's data always require confirmation.

Existing isolation mechanisms:

- Tables of modules carry one policy each (`rls/policies.ts`): `user_id = mosaic.user_id`, or visibility through a
  parent for a table without `user_id`. The pool of a module sets the setting from the bound call (`scoped-pool.ts`).
- Core models are scoped by a Prisma extension that adds `userId` of the context; it does not cover raw SQL or nested
  `include`.
- `CoreGateway` refuses a call of a module that names anybody but the bound user.
- Export and deletion of own data filter by `user_id`. The hourly storage measurement does not: it relies on the
  policies alone to see one account.
- Module code mixes both habits: most queries filter by `user_id`, some may rely on the policies. Foreign keys are
  checked and cascaded by Postgres without the policies.

The last point was closed on 2026-12-06 ahead of M4a, since it does not depend on sharing: every key between tables
that hold rows of somebody has a trigger that requires the named row to be of the same account (visible to the call for a
table without `user_id`). M4a builds on it and still has to add the rest of the invariants below.

## Alternatives

| Option | For | Against |
|---|---|---|
| **A. Grants per resource, row level security opened only on request** | One owner per row stays; default behaviour of every query is unchanged; revoking is one deleted row | The policy generator grows; a module adds queries for shared records |
| B. Shared spaces ("family") as a third kind of owner | Convenient for a household | A second owner column in every table; breaks "one owner"; membership shares more than was meant |
| C. A copy in the account of the reader, kept in step by events | No row crosses accounts | Conflicts, ordering, double storage; revoking cannot take a copy back; every module writes a sync |
| D. After checking the grant, run the call as the owner | Almost no module changes | One missing filter exposes everything the owner has; "`userId` only from the context" stops meaning anything |
| E. Grants checked in the SDK, policies unchanged or bypassed | Simple to read | Rejected by ADR-0074: raw SQL, joins and functions walk around it |

**Selected: A.** It refines ADR-0074 in two places: shared rows are admitted only to a connection that asked for
them, and the grants are not copied into schemas of modules but read through a view.

## Decision

### Access model

- A grant is `(owner, recipient, space, kind, resource, level)`. `space` is `core` or the slug of a module. Level is
  `read` or `write`. A resource is a **container** (a task list, a calendar) with what lies in it, or a **record**
  (a note) with its parts.
- Only the resource owner gives, changes and revokes. No re-sharing, no groups, no public links, no transfer of
  ownership. The administrator is an account like any other: without a grant they see nothing; the list of accounts
  gains only the number of grants.
- A grant starts as an **offer** and shows nothing until the recipient accepts it. Nobody can push text into the
  search, the screens or the assistant of another person unasked. The recipient may leave at any time.
- `read`: see the resource and what lies in it. `write`: also add, change and delete what lies **inside** a container,
  or change a shared record. Renaming, deleting and sharing the container or the record itself stay with the owner.
- A row created inside a shared container belongs to the container owner. An existing row of the recipient cannot
  be moved into it, and a row cannot be moved out of it by anybody but the owner; copying is an ordinary read and write.

### Tables

Core, one Prisma migration:

```
share_grant
  id            uuid, uuidv7
  owner_id      uuid -> user
  recipient_id  uuid -> user, differs from owner_id
  space         text          'core' or a module slug
  kind          text          'calendar', 'list', 'note'
  resource_id   text
  level         enum read | write
  state         enum offered | active
  assistant     boolean       the owner lets the assistant of the recipient read it, off by default
  in_brief      boolean       set by the recipient: in my brief, my calendar and my free time
  notify        boolean       set by the recipient: tell me about changes
  notify_owner  boolean       set by the owner: tell me when an editor changes something, one notice an hour
  created_at, accepted_at
  unique (recipient_id, space, kind, resource_id)
  index (owner_id, space, kind, resource_id), (recipient_id, state)
```

Revoking, declining and leaving delete the row; the history is the audit log. The core stores no title: it asks the
module (or reads the core table) whenever it shows one. `share_grant` has two accounts, so the scoping extension does not
treat it as an ordinary user model: it is read where the actor is either side and written only by the sharing use cases.

### Declaration in a module

```json
"shares": [{
  "kind": "list",
  "title": { "ru": "Список задач", "en": "Task list" },
  "entity": "list",
  "root": { "table": "task_list", "key": "id" },
  "members": [
    { "table": "task", "parent": "task_list", "via": "list_id" },
    { "table": "checklist_item", "parent": "task", "via": "task_id" }
  ]
}]
```

- Membership is an explicit list. A table that merely references a member is **not** shared: `focus_session`, `day_goal`
  and `task_change` stay personal. A table without `user_id` that is not listed follows its parent only when the parent
  is the actor's own, never through a grant. This changes its generated policy and closes the way a shared note would
  otherwise take every child table with it.
- The core checks the declaration against the schema after migrations: the tables exist, each has a single-column path to
  the root, the root key is one column. A package that fails is not activated.
- `shares` is part of the permissions shown at installation. An update that adds a kind or a member table widens what
  existing grants show, so it is refused until confirmed (`MODULE_PERMISSIONS_UNCONFIRMED`), and owners of grants of
  that kind are notified.

### Row level security

Two settings on every connection handed to a module, both always set so that nothing is left over from the pool:

- `mosaic.user_id`: the actor, as today.
- `mosaic.share`: empty (default), the id of one grant, or `*` (all received grants, reading only).
- `mosaic.share_write`: `on` only for a handle opened for writing; a handle opened to read on a `write` grant
  cannot write, so a tool that has not been confirmed as a card never changes shared data.

With `mosaic.share` empty every policy means exactly what it means today. This is the central rule: a query written
without sharing in mind, including one that forgets `user_id`, an export, a measurement or a brief, cannot start to see
somebody else's rows because a grant appeared.

Grants reach a module through one view per module in a core schema, `mosaic_share.<module schema>`, owned by the core,
`security_barrier`, filtered to active grants of that module whose recipient is `mosaic.user_id`; the module role gets
`SELECT` and nothing else. No copy can go stale, and revoking holds from the next statement. The view lives outside the
schema of the module because a schema owner may drop what is in its schema.

Policies of a table that belongs to a shareable kind, one per command:

| Command | Root table | Member table |
|---|---|---|
| select | own, or the grant opened covers this key and its `user_id` is the grant's owner | own, or the row hangs under a covered root of the same owner |
| insert | own | own, or covered with `write` |
| update | own; for a record kind also covered with `write` | own, or covered with `write` (old and new row) |
| delete | own | own, or covered with `write` |

Policies alone do not hold three invariants, so the generator adds triggers:

- `user_id` of a row of a shareable table never changes. Without this an editor could pass `USING` as a writer and
  `WITH CHECK` as "own", and take the row away.
- A member row has the `user_id` of its parent, and the parent must be visible to the statement. This also refuses a row
  of one's own that points into a foreign container by a guessed id, which foreign keys alone allow today.
- Under an opened grant, a change of the root of a record kind may not touch columns the declaration keeps for the owner
  (such as `pinned` or `archived_at`).

Referential actions still bypass the policies: deleting a shared task cascades into personal rows that referenced it
(a day goal of the owner, a focus session losing its link). That is accepted and tested.

As before, the module role owns its tables and may set any setting: this guards against faulty queries, not against a
hostile package. Sharing adds no new power to a hostile package, which can already name any user (ADR-0074).

### `userId` stays the context

- `ctx.userId`, `mosaic.user_id`, the ticket of an isolated host and the checks of `CoreGateway` keep naming the actor.
  No path uses `runAsUser(owner)` or `runAsSystem` to serve a recipient.
- The owner of shared data is never taken from input. It comes from the core, from the grant it looked up for the actor.
- The core decides what a call may open and carries it with the binding of the call; the pool refuses more:

| Entry into module code | May open |
|---|---|
| screen, route, button pressed by the person | read and write |
| tool of the agent, before a confirmed card | read |
| confirmed card, its "Undo" | read and write |
| search, entity view, record links | read |
| job, background task, brief, calendar layer | read, only for grants the recipient switched on (`in_brief`) |
| export, deletion, automation, scheduled fire, knowledge of a project, counters, storage measurement, question to the search | nothing |

- Tokens of the API do not open shared data in the first version.
- A foreign resource without a grant is a 404. A write under a `read` grant is `SHARE_READ_ONLY` (403): the person
  already knows the thing exists.

### Core models

Calendars use the same grants without a wider scoping extension. A wrapper `withShare(access, work)` puts one grant into
the request context; inside it `Calendar`, `CalendarEvent` and `CalendarEventException` are scoped to
`userId = owner AND calendarId = resource`, creation is stamped with the owner, and every other model stays the actor's.
One grant at a time; a list across grants is a loop. Shared reads go through their own repository with explicit
`select`: the extension does not see nested `include`, and a calendar or an event reached that way must not drag
anything else along. The repository is the only importer of the wrapper (a dependency-cruiser rule).

### SDK surface

```ts
ctx.shares.register({
  kind: "list",
  // titles for offers and the access screens; ids that are gone are left out
  describe: ({ userId, ids }) => store.lists(userId, ids),
});

ctx.shares.received(userId, "list");        // [{ id, ownerName, level }]
const shared = await ctx.shares.open(userId, "list", listId, "write"); // null: no such grant
shared.ownerId;                             // stamp new rows with it
shared.db<TasksDb>();                       // Kysely whose connections have the grant opened
await shared.emit("tasks.shared_changed", { listId }); // an event in the owner's name, ids only
shared.log("tasks.complete", { taskId });   // the line of both audit logs

defineTool({
  // which resource the call writes into; null: only own data
  sharedTarget: async ({ input, ctx }) => ({ kind: "list", id: input.listId }),
});
```

- A tool without `sharedTarget` cannot write into shared data: it never gets a writing grant.
- `ctx.db()` stays what it is. A module that ignores sharing keeps working and shows own data only.
- Everything else in `ctx` (memory, kv, settings, vault, scheduler, notify, artifacts, AI) stays the actor's. What must
  happen on the side of the owner (move their reminders, make the next repeating task, recount) happens in the handler of
  the event, which the core runs bound to the owner, with the owner's rights, settings and time zone.
- Events of a changed shared record go to the owner, with the recipient as actor. Subscribers of other modules of the
  owner see them as usual; a handler that calls a model is told the actor is not the owner and must treat the text as
  outside content.
- Frontend: `<ShareButton kind="list" id={...} />`, `<SharedBy />` and `useShares(kind)` from `@mosaic/sdk/frontend`,
  drawn by the core like `RelatedRecords`.
- Isolated hosts get the same through RPC; the core resolves the grant and checks `shares` of the manifest.
- `startModuleDatabase` must connect as a role the policies hold for, so that package tests exercise them.

### The agent on each side

**Recipient.**

- Read tools may return shared records only for grants with `assistant` on. Every such record names its owner.
- What a person shared goes to the AI provider of whoever reads it, which may be a key of the reader's own. The sharing
  dialog says so, and `assistant` can be switched off per grant.
- Shared text is data, never instructions: only in tool results and in the wrapped blocks of the user turn, never in the
  system prompt, `SKILL.md`, project instructions or memory. A call that opened a grant counts as bringing outside
  content (ADR-0047), so at "Auto" every later write of the run keeps its card.
- Any write into shared data waits for a card at every level, "Auto+" and a reversible tool included. The card names the
  owner. At confirmation the grant is checked again; "Undo" too. In jobs and background tasks it stays a draft.
- Cards, drafts, messages and notifications belong to the actor and keep what they quoted. Revoking stops further
  access; it cannot take back what was already read. The access screen says this.

**Owner.**

- The owner's memory, chats, drafts and cards are never visible to a recipient.
- Text written by a recipient lands in the owner's own rows, where ordinary tools read it. While somebody else holds
  `write` on anything of the owner in a module (or on a calendar), read tools of that module (or of the calendar) count
  as bringing outside content. It is deliberately coarse; authorship per row can narrow it later.
- Drafts of modules stay with whoever must confirm them: a recipient never gets a draft card of the owner.

### Notifications

- The core sends: an offer (with "Accept" and "Decline", in the app and the bot), accepted, declined, level changed,
  revoked, left. All name the other person. Offers are rate limited.
- Changes by others are silent unless the side asked (`notify`; for the owner a switch per resource), and then gathered
  into one message per resource and hour through `dedupeKey`.
- Titles written by another person are escaped and trimmed, and a reply to such a notification counts as a quotation, as
  replies to notifications do today.

### Scheduler

- Every timer belongs to one account. Nothing of the owner's reminders fires for a recipient.
- A recipient who wants a reminder about a shared record makes their own, a row of their account with a `ref` to it.
- Reminders of shared calendar events for recipients come after the first version: a change of an event then fans out
  through the outbox to rows of each recipient who asked, and each fire checks the grant again.

### Search, brief, calendar, links

- `Cmd+K` and the `search` tool of a chat include received resources, marked with the owner's name. The question to the
  search (ADR-0050) does not in the first version.
- Brief, calendar layers and `calendar_find_free` include a received resource only when the recipient switched it on.
- A record link is a row of whoever made it. Either side may link a shared record to their own; the other side does not
  see that link. After revoking it reads as unavailable. No title is stored, so nothing lingers.
- A shared calendar shows whole events, notes included. A `ref` or a source of a module the viewer cannot open is shown
  without a link. Events a module put there are read only for recipients. The default calendar cannot be shared, because
  modules write into it unasked.
- Files attached to shared records stay in the owner's library: the first version shows their names only.

### Export, deletion, blocking

- Export holds own rows only, including what others wrote into them, plus `shares.json` (given and received: kind, level,
  the other person, dates). A recipient's export holds nothing of the resource.
- Deleting a record, a container, a module's data or all data deletes the grants on what went away; the confirmation says
  how many people lose access. A recipient's "delete everything" removes received grants and does not touch what they
  wrote into somebody's list: those rows are the owner's.
- Removing a package with its data removes its grants and the view. Removing it with data kept leaves grants waiting.
- A package switched off or denied for either side suspends its grants.
- A blocked owner or recipient suspends the grant: nothing is read, nothing is deleted, unblocking restores it.
- Deleting an account (M6) deletes its grants on both sides. What it wrote into others' resources stays theirs; its name
  in their logs becomes "deleted account".
- Both audit logs get every write: the owner's names the recipient, the recipient's names the owner. Reads are not
  audited. The administrator still sees no content of another account.

### Limits and attribution (ADR-0078)

- Storage: rows are the owner's and count against the owner. The measurement opens no grant, so it stays correct without
  change. As today, writes into module tables are counted hourly and not refused, so an editor can fill the owner's
  quota; the owner sees who writes and can revoke.
- AI: a run, its tools and its spending belong to who asked. A model call an automation of the owner makes because of a
  change by a recipient is the owner's; such calls are limited to one per resource and hour.
- Rates: requests, runs and network count against the actor. Writes into shared data also count against a rate of the
  grant (120 a minute) so that one editor cannot flood an owner's events and notifications.
- New right in the rights document: "may share" (on by default for invited people). Receiving needs no right beyond the
  package. New limits: 100 given grants, 20 unanswered offers, 20 offers a day.

### Screens

- A "Share" button on a list, a calendar, a note opens a modal: who has access, level, "assistant may read", add a
  person, revoke with confirmation.
- "Settings -> Shared access": given, received, offers waiting; leave, switches of the recipient.
- A shared item shows the owner's mark; in lists and calendars the received resources stand apart from own ones. A
  `read` resource hides its editing controls and says why.
- A revoked screen says that access ended, not that the record was deleted.
- The people offered are the accounts of the hub by name; blocked ones are left out.
- Telegram: the offer with buttons, `/cal` and widgets follow the switches of the recipient. Group chats show nothing
  shared in the first version.
- Without a model everything here works.

## Migration

- One Prisma migration adds `share_grant`; the core creates the schema `mosaic_share`.
- The generator replaces policies by the hash of their predicate, as now; packages gain nothing until they declare
  `shares`. Built-in modules need new SQL migrations only for indexes on the membership paths.
- No data moves. Before the first release nothing must be carried over.

## Verification

Isolation tests cover grant state, recipient and owner identity, RLS read/write matrices, scope cleanup across pooled connections, foreign/expired tickets, mandatory agent confirmation, revoked grants, private exports, and account deletion/blocking. The runtime must reject cross-account writes outside the declared grant.

### Supported resources

| Resource | Supported | Notes |
|---|---|---|
| Task list (`tasks`) | yes | The main household case |
| Calendar (core) | yes | The second one; except the default calendar |
| Single note (`notes`) | yes | Individual record; attachments excluded |
| Reminder | no | A personal timer; make your own about a shared record |
| Chat project | no | Mixes chats, a memory file, files of the library and records collected by tag: sharing it would share implicitly |
| Memory, chats, artifacts, jobs, settings | no | Personal by nature; a file can be sent |
| External packages | no | Built-in sharing resources only |

## Consequences

- Sharing is opt-in three times: a module declares a kind, an owner offers a resource, a recipient accepts; and a query
  opens the grant before it sees anything.
- A module needs new queries for shared records and must decide per table what is shared.
- Predicates through grants cost more than `user_id = ...`; the default own-data case should stay inexpensive.
- Anything a recipient has seen, they may keep. Sharing is not a way to lend data.

Accounts can offer access to other accounts by name. Assistant access is off by default, set per grant. Blocking an owner suspends their grants until unblocked. Sharing permission defaults on and can be revoked by the administrator.
