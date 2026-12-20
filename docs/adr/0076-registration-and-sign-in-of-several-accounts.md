# ADR-0076: Registration, sign-in and account management

Date: 2026-12-05. Status: accepted. Builds on [ADR-0074](0074-multi-user-accounts-and-isolation.md); replaces the
sign-in by a button in the bot.

## Context

Multi-account sign-in cannot reuse the administrator confirmation flow. A request has no account identity yet,
so forwarding a login link could lead to accidental approval.

## Decision

### Registration

- `app_setting` `registration` is `closed` (default) or `invite`. There is no open mode, people come only
  by invitation.
- An invitation has a label, a number of uses (1 to 20), a lifetime (1 to 30 days) and can be revoked. Its code is 128
  random bits; the database keeps its hash and 5 first characters, and the links are returned once.
- An account is made in one place, from a Telegram id that Telegram signed: `/start join_<code>` in a private chat of the
  bot followed by a consent button, or the Mini App opened with that `start_param`. A use is taken by one conditional
  update in the transaction that makes the account. Closing registration silences invitations already given.
- Consent comes first and says what the administrator sees, and that whoever holds the server can read everything.
- A blocked account is never made again by an invitation.

### Sign-in in the browser

- The page creates a request that belongs to nobody and shows a six-digit code and a link `?start=login_<code>` to the
  bot. Nothing is sent to anybody.
- Opening the link binds the request to the Telegram account that opened it; the first one keeps it. The bot names the
  browser and the address and offers only "it was not me".
- The person types the code of the page into the bot. Three wrong codes end the request. A link of somebody else's page
  therefore needs the code of that page, which its author would have to talk the person into typing; the bot's words and
  the page warn against exactly that. This is not phishing-proof: a page that shows both the link and the code to a victim
  still depends on the victim reading the device and address the bot names.
- A forwarded message is not an answer. Opening, answering and polling are rate limited.
- The Mini App keeps signing in by `initData`.

### Blocking

- `user.blocked_at` replaces `deleted_at`. Blocking revokes sessions and API tokens, deletes push subscriptions, denies
  pending sign-ins, skips queued job runs, stops agent runs and takes the Mini App menu button back. Work scheduled for
  later is refused where it is picked up: scheduler, delivery, agent turns, jobs, background tasks, automations and the
  workers of queues read `blocked_at`. The data stays. The administrator cannot be blocked.
- Removing an account with its data is M6.

### What the administrator sees

The list of accounts carries the name and handle Telegram gave at registration, role, dates, money spent on AI, counts
and bytes, and codes of errors with their number. It carries no titles, texts, file names or error messages.

### First run

The wizard of the installation stays the administrator's. A person has a run of their own (`/api/welcome`, kept in
`user_setting`): what they get and what is visible, look, second factor, their own AI provider, memory.

## Consequences

- The bot must be on both to invite and to sign in; the database fallback of the README now names the account.
- What a new person may use is set by rights, [ADR-0077](0077-rights-of-an-account.md). Until M5 the cap of shared AI
  keys is the only limit, and the quota of artifact storage is one for the whole hub. The invitation window says so.
- Pending sign-in requests of before the migration are dropped.
