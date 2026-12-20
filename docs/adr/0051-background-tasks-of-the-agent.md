# ADR-0051: Background tasks of the agent

Status: accepted (2026-12-04)

## Context

Users need long-running tasks that report progress after the browser closes. Conversation runs are short;
scheduled jobs (ADR-0015) are read-only and stateless between runs.

## Decision

### Shape

- A task is a row of `background_task`, and that table is its queue. It has a goal, a done criterion, a money limit, a
  time limit, a cap on runs and an interval of reports. The code lives in `packages/jobs/src/background`.
- It has two conversations: the one it was started in, which gets the reports, and a hidden one of kind `job`, where
  its runs happen. The plan of the task is the plan of the hidden conversation.
- A step is one ordinary agent run (at most 12 loop steps, 10 minutes). It gets no history. Its one message holds the
  goal, the criterion, what is left of the limits, the notes of the task, what the owner wrote in the chat and decided
  on cards since the last step, the cards still waiting and the writes of the previous run. The run saves notes, a
  report and "done" with the tool `task_checkpoint`.
- `worker` takes due tasks with `FOR UPDATE SKIP LOCKED` under a lease it renews. A lease that went stale belongs to a
  dead worker: its run is marked interrupted and the next run is told to check before repeating anything.
- The chat stays free. The owner's words are answered there as usual and also read by the next step.

### Start

- The tool `task_start` is given to answers to the owner only. It is a write that keeps its card at every level,
  `auto_plus` included (amends ADR-0047): the card shows the goal and the limits, and approving it approves the work.
- Or the button "Run in the background" in the web and the Mini App.
- Runs of tasks and of jobs get neither `task_start` nor the tools of jobs, so a task cannot start another one.
- The plan of a task never waits for approval.

### Write policy

The level of a task (`ask`, `auto`, `auto_plus`) is its own, starts at `ask` and is changed only by the owner on the
web, by a route that takes a browser session and never an API token. A new task cannot carry a level, no tool changes
it, and Telegram shows it without changing it.

- At `ask` a task reads by itself. Every write becomes a pending call, the reversible ones included, and so does every
  deletion. An MCP server with "ask before writing" off writes at once.
- A card whose result the next step depends on pauses the task: a write of an MCP server set to ask, a script of a
  skill, installing an extension, connecting a server, and a question (`ask_user`). Later writes of that run are held
  back. Other cards pile up while the task goes on.
- `auto` and `auto_plus` act exactly as ADR-0047 says. "Content somebody else wrote" is a flag of the task: set at
  creation when the request followed such content, set when a run calls a tool that brings it in, and cleared when a
  step picks up new words of the owner that carry no file and are not forwarded.
- A decision on a card of a task starts no continuation run: the next step reads it. A task paused for decisions goes
  on once the cards it waited for are decided.

### Limits and protection

- Mandatory: money (1 to 10 000 RUB) and time (10 minutes to 7 days, pauses not counted). Runs: 30 by default, 100 at
  most. Reaching any of them stops the task for good.
- Every model call is in `ai_usage` with the source `background:<id>` and counts against the hub's spending limits like
  any other. Against the limit of the task a call of unknown price counts with an assumed price.
- Three unfinished tasks at most. Three runs in a row with no progress pause a task, and so do three failed runs.
  Progress is a newly closed plan step, the first plan, or a write no earlier run made or proposed. Notes alone are not
  progress.
- Without AI (switched off, not set up, over a limit) a task is paused and goes on by itself when the model is back.
- "Pause" and "Stop" cut a running step within a few seconds.

### What the owner sees

- A report in the chat when a plan step closes, not more often than the interval; one at once on a pause or the end,
  with a notification whose Telegram message carries the waiting cards.
- Above the composer: state, steps, runs, money, "Pause" or "Resume", "Stop", and the details with the plan, the notes
  and the writes, those done without a card with "Undo".
- In Telegram one message per task, edited in place, with the same buttons. `api` keeps it up to date, since the bot
  that answers the buttons lives there.
- Pauses, ends, changes of level and writes are in the audit log. The export has `tasks.json`; deleting everything
  removes the tasks, deleting a period removes those that ended before it.

## Consequences

- A step starts from notes, not from the transcript. It is cheap and survives anything, and what the agent did not
  note is lost to later steps.
- The progress test is mechanical. An agent that keeps proposing slightly different writes looks busy until a limit
  stops it.
- Under `auto_plus` a task can delete data with nobody watching, prompted by a page it read. The warning of ADR-0047 is
  all that stands before it.
- A task started in a chat of a project works with its instruction, memory file and files, read from that chat on every
  run; passages are looked up by the goal and the done criterion. The steps are answered by the model of the project
  if it has one, else by the `chat` role. A clean project gives its instruction alone.
- A report is the agent's own words in the chat. As with the digest of a job (ADR-0047), later answers there do not
  count it as content somebody else wrote, even when the task read such content.
