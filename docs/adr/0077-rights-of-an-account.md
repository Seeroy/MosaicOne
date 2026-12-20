# ADR-0077: Account permissions

Date: 2026-12-06. Status: accepted. Builds on [ADR-0074](0074-multi-user-accounts-and-isolation.md).

## Context

After M2, new accounts can use every installed package and most features, but no shared AI keys. The
administrator needs controls for these rights.

## Decision

### Rights

- One document per account (`account_rights`): which packages (`builtin`, `all` or a chosen list), six switches (own AI
  keys, remote MCP servers, HTML widgets, API tokens, web search, image generation) and the shared keys: offered models
  by role plus a monthly cap in roubles that cannot be left out or be zero.
- The administrator has everything and no row. An account without a row, or with a row that no longer reads, has the
  least: built-in packages, every switch off, a cap of 100 ₽, no shared models.
- Rights are read from the database at every check, with no cache, so a right taken away holds at once in the api, the
  worker and the bot.
- A profile (`rights_profile`) is a named document. An invitation copies it when it is made; the account copies the
  invitation. Changing or removing a profile changes nothing already made.
- Changing the rights of an account and creating or changing a profile need step-up; all of it is audited with the diff.

### Packages

- A package is installed once. For an account it is `on`, `off` (their own switch, Settings → Modules) or `denied`.
- The module runtime refuses before any code of a package runs: tools, previews, undo, routes, views, entities, search,
  knowledge, record links, counters, brief, calendar layers, commands, automations, events. Lists (tools, guides,
  navigation, widgets, commands of the bot) leave it out. Scheduled rows of it pass in silence. Data stays, and the
  export of one's own data and its deletion still cover it.
- What a package once wrote into core data of the account (memory files, calendar events) stays: it is the account's.

### Shared AI keys

- Only connections of an administrator can be offered, model by model and role by role. A user sees the name of the
  connection and the offered models; no address, key, parameter or other model.
- A role of a user is answered by the offered model they picked, else by their own connection if they may have one, else
  by the first offered. Rows of a user never point at a connection of somebody else. Shared roles have no spares, and
  their words, prices and switches are those of the administrator.
- Every call on a shared key passes a gate: under a lock of the account it checks the offer and the cap and holds 2 ₽ in
  `ai_shared_charge`; the usage row replaces the hold with the cost. A refused call releases it, a call that broke off
  keeps it. A call whose price nobody knows is estimated high (USD at 150 ₽, otherwise 2 ₽ per 1000 tokens, at least
  1 ₽, a picture at least 15 ₽). The month is the calendar month in UTC.
- The ledger is not part of the data of the account that it may delete.
- Error texts of a provider are not passed to the user of a shared key: only the code.

### The other switches

- Own AI keys: adding, changing and using one's own connections. Private addresses stay the administrator's.
- API tokens: creating one, and every request that carries one.
- Web search: the web tools of the agent and one's own feeds. A package with its own `web` permission is not covered.
- Image generation: the tool, the queued picture and the offered `image` role.
- HTML widgets: putting a page on the home screen, showing it, giving it data and storage. A page already there stays on
  the board and says why it does not open.
- Remote MCP: servers of one's own under `/api/mcp`, by address or a remote entry of the registry; never a program on
  the hub, never a private address, no skills. Their tools reach only runs of their owner.

## Consequences

- Supersedes the note of ADR-0076 that a new person gets every module and no shared key.
- Accounts made before this stage fall back to the least until the administrator gives more.
- A run that already has its web or MCP tools keeps them until it ends; calls of packages and of models are checked one
  by one.
- The limits of M5 (own spending, storage, jobs, frequency) are still to come; the cap of shared keys is the only one.
- One hold of 2 ₽ is all that is reserved, so a single expensive call may end above the cap by its own price.
