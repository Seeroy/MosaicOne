# ADR-0015: Scheduled agent jobs created in natural language

Status: accepted (2026-12-02)

## Context

Module automations are fixed in code. Users also need recurring agent jobs described in natural language, such
as a daily Habr digest at 9.

## Decision

- An `agent_job` has a title, an RRULE schedule in the owner's time zone, an instruction plus an "adjustments" block
  learned from feedback, sources, a delivery target (main conversation or the job's own conversation), an output
  format (digest widget, text, artifact), model roles and a budget per run and per month.
- Jobs are created by the agent through `jobs_create` with a confirmation card, or by a form on the Jobs screen.
- The core scheduler fires `job.run`; the agent runs in a `conversation.kind = job` with read-only tools (web, feeds,
  hub search, module reads). Any write produced during a run is returned as a draft attached to the result and waits
  for the owner. Jobs never write on their own.
- `job_seen_item` stores what was already delivered so digests do not repeat. "Not this" / "more like this" feedback
  is appended to the job's adjustments.
- Missed runs execute on start if late by less than half the interval, otherwise they are skipped and logged. Three
  failures in a row pause the job and notify the owner.
- Every run is logged with the full agent trace and its cost, and appears under "Jobs" on the spending screen.

## Consequences

- Recurring research and monitoring need no code and no new module.
- Read-only execution keeps prompt injection from fetched pages away from hub data.

## Implementation (2026-12-02)

- **Package `packages/jobs`.** Tables `job`, `job_run` (the journal) and `job_seen_item`. The schedule is a row of
  `scheduled_fire` with source `job` and the job id as key; `tick` hands such a row to the source handler in the fire
  transaction instead of making a notification, and the handler queues a `job_run` (or writes it as skipped).
- **Queue.** The `job_run` table is the queue: the agent worker claims `queued` runs with `FOR UPDATE SKIP LOCKED`, two at
  a time. A run left `running` for 30 minutes belongs to a dead worker and is closed as interrupted.
- **One conversation of kind `job` per run**, so a run has no history to drag along. The agent executor runs it
  "unattended": the `chat` role, `ai_usage.source = job:<id>`, no plan or question tools, only the reading tools of memory
  and artifacts, and every write (reversible ones too) held as a card. The result is added to the main conversation as a
  message carrying the run id, which is what makes its cards appear in the owner's chat.
- **Limits.** Before a run: the owner's day and period limits (`exhaustedLimit`) and the job's calendar-month budget
  stop it as `skipped`; the owner is told once per reason. During a run: the per-run budget stops it as `stopped` and
  its `job_seen_item` marks are taken back. Defaults of a new job are 20 RUB per run and 500 RUB per month. A call
  whose price is unknown cannot count towards a budget; the step cap (16) bounds such a run.
- **Nothing new.** A run answers `[NO_UPDATE]` when there is nothing to report: it is logged, nobody is messaged.
- **Feedback** ("Not this" / "More like this") is a line appended to `job.adjustments`, capped at 2000 characters with
  the oldest lines dropped first; the run prompt carries it.

## Update (2026-12-03): digest view, feedback under the message, model role, unpriced calls

- **Digest.** A run has one more core tool, `job_digest` (reading, items with title, link, summary and reading time). It
  returns a view of the core, shown under the delivered message in the chat. Its buttons are ordinary view actions under
  the write policy: "Not this" calls the reversible `jobs_feedback`, "To notes" calls `notes.create` and is offered only
  when that tool exists. The notification (and so Telegram) carries the same items as text.
- **Feedback under the message.** A chat message of a job carries `job: {jobId, jobRunId}`; the feedback endpoint takes
  the run instead of a note and uses the start of its result as one.
- **Model role.** A job runs on `chat` or `fast`; while no model is assigned to `fast`, it runs on `chat`.
- **Unpriced calls** count towards the budget of a run at an assumed 0.2 RUB per 1000 tokens (1 RUB for a call that
  reports no tokens). The number only guards the budget: the journal and the spending screens still say "unknown", and the
  monthly job budget sums known prices only. This replaces the earlier note that the step cap alone bounds such a run.

