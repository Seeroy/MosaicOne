# ADR-0083: Package permission review and install approval

Date: 2026-12-07. Status: accepted. Builds on [ADR-0009](0009-installable-module-packages.md),
[ADR-0020](0020-external-packages.md), [ADR-0039](0039-owner-grants-for-isolated-modules.md) and
[ADR-0046](0046-modules-written-by-the-agent.md).

## Context

Installation dialogs show abbreviated permissions, sometimes collapsed. CLI installation bypasses administrator
consent; agent-built modules require the administrator to open the web. Both need full permission review and
Telegram confirmation.

## Decisions

**Plain words for every right.** `permissionWording` in `@mosaic/i18n` turns a described permission (`id`, `items`,
`limit`) into a title, a sentence of what the module can do and the full scope (hosts, keys, AI roles, other modules'
functions, events). The web and the bot use the same function and the same messages. `describePermissions` now gives
the daily AI budget as `limit` instead of a `N/day` item. A test builds a manifest with every key of the permissions
schema and fails when a key shows up as no kind, or a kind has no wording in either language. The install dialog no
longer folds the list: every package of a batch shows all its rights, new ones in an update highlighted, removed ones
listed; the dialog body scrolls.

**Install requests.** An install started where the administrator is not looking is a row of
`module_install_request` (a user model of the administrator) with the archive, its sha256, the sha256 of the build
installed at the time (`baseSha256`), the source (`agent` or `cli`) and an expiry of 24 hours. Nothing of the package
runs before an answer. Sources:

- the agent's new tool `module_install` (`write`, reversible: undo withdraws the request); the agent still cannot
  install;
- `bun run module install`, which no longer installs and lost `--trust`, `--allow-unsigned`, `--allow-permissions`:
  a shell on the server is not the administrator's word.

A newer request for the same module supersedes the older one. A notice on Redis (`mosaic:module-install-requests`)
tells api; a sweep every five minutes catches what a notice missed (api down, bot off at the time) and expires stale
requests. The archive is dropped when the request is answered; transient package files stay out of S3, like the
installed packages themselves.

**Answering.** The web lists the requests in Settings, Modules, under "Waiting for your answer", with the same review as
an uploaded file, and answers through `POST /api/modules/install-requests/:id/approve` (administrator, browser session,
step-up) or `/decline`. The bot sends the administrator a message with the name, version, author, signature,
publisher, trust level and every right, escaped HTML, link previews off, with "Install" and "Decline". The
`callback_data` is only `mi:y|n:<request id>`; the answer counts only when the sender's verified Telegram id belongs to
the administrator who owns the request, the press is in their private chat with the bot, on the very message the hub
sent (its id is stored), and not on a forwarded copy. The transition out of `pending` is one atomic update, so a
request is used once. An answer after the expiry, or after the installed build changed, is refused
(`MODULE_INSTALL_REQUEST_GONE`, `MODULE_INSTALL_REQUEST_STALE`). An answer in one place replaces the question in the
other: the web list polls, the bot message is edited to the outcome. A long list is cut only in its items (hosts,
names) with a pointer to the web, never in the rights themselves.

**Step-up.** A Telegram account alone does not stand in for the second factor. When the administrator has TOTP on,
the message carries only "Decline" and a link to the web, and a crafted "Install" press gets "only on the web with a
code"; the install happens on the web under step-up. Without TOTP the web route needs no code either, so the bot's
button is the same yes.

**Audit.** A request is written once when api takes it up (`module.install-request`, actor agent or system); an answer
on the web goes through the interceptor (`module.install`, `module.install-decline`), an answer in Telegram writes the
same actions with source `telegram`; all of them also land in `admin_audit_log`.

**Trust.** A build of the agent installs isolated even over a promoted version, as the studio route does. A request
from the server keeps the installed trust level on an update and is isolated when new; promotion stays its own step.

## Consequences

- Installing from the server now needs the administrator's answer; with no bot it waits on the web.
