# ADR-0052: The agent asks and suggests

Status: accepted (2026-12-04)

## Context

The assistant should offer relevant follow-ups, ask about missing fields, suggest unused features and check in
periodically. It must remain generic (ADR-0002), respect job write limits (ADR-0015), work without a model and
avoid notification noise.

## Decision

### What a module declares

`ctx.asks` takes plain data, so an isolated module declares the same as a built-in one:

- an **intake**: one of the module's own write tools (never `destructive`), described for a form (`fields`,
  `textField`) and for a model (`about`). Another module may offer it only when its id is listed in `exports` of the
  manifest, and the offering module names the target in `dependencies` or `optionalDependencies` and in
  `permissions.modules.call`. Activation refuses a declaration without them.
- a **follow-up**: after which own tool, which intake to offer, one question, conditions on the fields of the record
  and templates that prefill the offered input.
- a **missing field**: after which tool, which field, one question with up to four ready answers, and the write tool
  that stores the answer.

`ctx.asks.expect(provider)` returns what the module expects of a day, filled or not. Only intakes of active modules are
ever offered, so a disabled or removed module disappears from every question.

### Where questions come from

The core observes successful calls of write tools in `api` and `worker`. After one it asks at most one thing, the
missing field first. The record is saved before the question exists; an unanswered question expires and changes
nothing. A hint about a feature of the core may take the place of a question when nothing else is asked.

Writes made through screens of a module (its REST routes) and saves of entities do not pass through a tool call, so the
module says what they equal: `records` on a route and `recordedAs` on an entity name the write tool of the module a
success counts as. Declarations of follow-ups and missing fields stay keyed by tools. A commit that only changed an
existing record asks nothing.

### The evening talk

A daily core job, `ask.evening`, off by default. It gathers expectations, creates one question and returns it as the
result of the scheduler job. While the talk is on, the evening brief returns nothing at its own time and travels inside
the message of the talk, so there are never two messages. When the talk keeps quiet (no answers lately, or nothing to
ask), the brief goes alone.

### Answering and writing

A question is a row of `agent_ask`; its notification has the same id, so an answer given anywhere takes back what was
not yet sent. Telegram messages with buttons are made by `api` (ADR-0031).

A run on a schedule only creates the question. Every write starts with an answer of the owner:

- a button or a filled form is the confirmation: the tool runs through the drafts of modules (ADR-0027), with the audit
  and "Undo" where the tool can be undone;
- a free answer, typed or dictated, is queued and sorted by one model call (role `fast`, else `chat`) into a card of
  records. The card can be edited, trimmed or dropped, and nothing is written before the yes. The call goes to
  `ai_usage` with the source `automation:asks`.

Without a model the evening message lists the gaps with a button for each, which opens the form of the intake; in
Telegram a reply can fill an intake whose `textField` is all its tool still needs.

### Not being a nuisance

Defaults: follow-ups, missing fields and hints on, the evening talk off, at most three questions a day, at least
fifteen minutes apart, none in quiet hours, focus or a hold of notifications. A refusal or silence delays the same
question for 1, 2, 4 and up to 14 days; every third recent refusal lowers the daily cap by one, never below one. The
evening talk backs off in days, up to a week. A hint is given once, hints are a week apart and none comes in the first
two days. "Never offer this" mutes one question; settings switch every part, and every module, off.

## Consequences

- Two tables of the core, `agent_ask` and `ask_setting`; both are in the export of the owner's data.
- No new tool of the agent: the model neither asks these questions nor can change their settings.
- A module that wants to be asked about declares intakes; without a declaration nothing changes for it.
- A route or an entity that names no tool stays silent: the core cannot tell what its write means.
- A card of several records offers one "Undo" in Telegram that takes back all of them, only while every one can be.
