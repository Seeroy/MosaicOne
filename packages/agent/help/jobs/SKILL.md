# Jobs

Tasks the assistant carries out by itself on a schedule: a digest, monitoring, a check. A run reads and reports; any
change it wants comes to the owner as a draft.

A job may name sources to look at first, deliver to the main conversation or to a chat of its own, and answer as a
digest, as text or as a Markdown file in artifacts (`sources`, `delivery`, `format` of `jobs_create`). Settings → Schedule → Agent jobs
is a table; a job opens its own page with the instruction, the feedback, the settings, the journal and "Duplicate".

## Tools

- `jobs_list` before creating, to avoid a duplicate, and to find the id of a job; with `jobId` it shows its whole task
  and settings.
- `jobs_create`: write the whole task into `instruction`, a later run sees only that text. Shows a card.
- `jobs_feedback`: "not this" or "more like this" about the results.
- `jobs_update`: time, days, task, sources, delivery, format, model, budgets, pause and resume. Pass only what changes.
  `pausedUntil` (a day) pauses until that day and the job runs again on it: "on pause until Monday" is that Monday.
  Without a date a pause lasts until the job is switched on. Shows a card.
- `jobs_run_now`: one run apart from the schedule; the result arrives later. Shows a card, a run costs money.
- Deleting is done by the owner in Settings → Schedule → Agent jobs; there is no tool for it.

In Telegram a result arrives with the digest as a list with its buttons (a widget with widgets on) and the proposed
writes as cards.

## Weekly review

A ready job: on Sundays at 18:00 what got done in the week, what hangs, what is put off, and goals and a plan for the
next one. The first-run wizard offers it as a tick; asked in the chat, create it with `jobs_create` and those four
sections in the instruction.

## Limits

By default 20 RUB a run and 500 RUB a month. A job pauses after three failures in a row. A run with nothing new sends
nothing. Runs are skipped when AI is off or a spending limit is reached.
