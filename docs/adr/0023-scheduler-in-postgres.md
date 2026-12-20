# ADR-0023: PostgreSQL-backed scheduler

Status: accepted (2026-12-02).

## Context

Postgres is already the scheduler’s source of truth; modules have no timers. The remaining questions are
dispatch, downtime recovery, repeat calculation and duplicate-free Telegram delivery.

## Decision

- **One table, `scheduled_fire`.** A module calls `ctx.scheduler.at({ key, at, timeZone, title, rrule? })`; the row
  is upserted by `(source, key)`. The core keeps the instant, the module keeps its own entity and the key.
- **The notification is written at fire time from data stored at schedule time.** The module is not called back, so
  the same code works for in-process and isolated modules later (no RPC on the fire path), and a module that is
  broken or removed cannot stop a reminder. The cost: a module that edits a reminder's text must re-schedule it.
- **Fire in one transaction.** The coordinator (the worker, every 15 s) takes due rows with `FOR UPDATE SKIP LOCKED`
  and in the same transaction writes the `notification`, moves a repeating row to its next time or marks a one-off
  done. A crash fires nothing; two coordinators never fire the same row.
- **Delivery to Telegram is a second step over the `notification` table.** Attempts are counted before the send and
  capped, so a notification that keeps failing stays in the app only. This is at-least-once: a crash between the
  send and the mark can repeat one message and never loses one.
- **Downtime.** A fire up to 12 hours late is delivered with "late by N min"; older ones become a single "missed N"
  notification. A repeat jumps to its next occurrence after now, so a week of downtime is not fired as seven days.
- **Repeats are a subset of RRULE** (`FREQ`, `INTERVAL`, `BYDAY` for weekly), counted on the wall clock of the
  schedule's time zone so "every day at 10:00" stays at 10:00 across a clock change. Anything else is refused at
  schedule time, so a rule is never silently turned into another schedule. `COUNT`, `UNTIL`, `BYMONTHDAY` and the
  rest join when a module needs them.
- **Times cross the API as wall-clock strings** (`YYYY-MM-DDTHH:mm` plus a zone), not offsets: it is what a model can
  produce reliably from "tomorrow at 10", and it keeps the zone rules in one place (`zonedToUtc`).
- **Permission and tiers.** `permissions.scheduler`; built-in and trusted modules only for now, like AI providers,
  because the host RPC for it is not built. The key namespace is the module slug, and a key belongs to the user who
  created it.

- **Core jobs are the exception to "no callback on fire".** A row with source `core` and a registered key (today only
  `brief.morning`) builds its text when it fires, because the morning brief reads today's data. The handler runs in
  the fire transaction; if it throws, the stored text is used, and if it returns nothing no notification is made.
  Every user gets the brief by default at 08:30 in their own time zone; the worker adds the row when it finds a user
  without one.

## Pause

`scheduled_fire.paused_at` switches a row off without deleting it: the coordinator skips it, and a default job such as
the morning brief is not made again for a user who turned it off. Resuming a repeating row moves it to its next
occurrence, so the days it was off are not caught up. The owner sees and controls these rows in Settings →
Automations (`/api/automations`).

## Urgency and days off

`scheduled_fire.urgent` marks a reminder the owner asked for at a certain time. It is copied to the notification, which
then ignores quiet hours, focus and holds and may fall back to Web Push, while staying an ordinary message that can be
put off (`critical` is for notices that cannot). `scheduled_fire.skip_holidays` makes a Monday to Friday rule leave out
the days off of the Russian production calendar. The calendar is a table in the repository, taken from the Labour Code
and the yearly government decrees, so firing never depends on an outside service; a year it does not list has no days
off. Working Saturdays are not added to the rule.

## Consequences

- Reminders survive restarts and run on whichever worker is up; adding workers needs no change.
- Quiet hours, focus mode and holds are a filter between `tick` and the send; the notification row is what they read.
- Telegram buttons ("snooze") need the bot in the api to handle callbacks; the notification can carry a `ref` for
  that, which `scheduled_fire.ref` and `notification.ref` already store.

## Alternatives considered

- **BullMQ delayed jobs.** Redis loses the schedule on a flush and cannot be queried for "what is coming".
- **Calling the module on fire.** More flexible (the module can build the text late) but needs RPC to hosts and makes
  a reminder depend on the module being healthy.
- **A full RRULE library.** More coverage, but it brings a time zone model of its own; the subset covers what the
  assistant and the form produce, and the library can replace `nextOccurrence` behind the same function later.
