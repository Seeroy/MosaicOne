# Reminders

A reminder says something to the owner at a time, once or on a repeat, in Telegram and in the app. The core keeps the
schedule and fires it on time, even after a restart.

## When to use

- "Remind me...", "ping me tomorrow at 10...": `reminders.create`. "I need to..." is a task: use the tasks module. A date
  and an hour of something the owner attends ("5 January 12:00 dentist") is a calendar event, and "remind me an hour
  before" it goes into the `reminders` of that event.
- "What reminders do I have?": `reminders.list`.
- "Later", "in an hour": `reminders.snooze` (can be undone). "Move it to Friday 9:00": `reminders.reschedule`.
- "Done", "I did it": `reminders.done` for a one-off (can be undone). A repeating reminder is never done: it moves on
  by itself, and stopping it is `reminders.cancel`.
- "What is coming this week?": `show_view` with `reminders.upcoming` (`{ days: 7 }`) instead of retyping the list; its
  rows carry "Done" and "Put off" buttons.
- "Cancel the reminder": `reminders.cancel` (asks first).

## Briefs and other modules

- The morning brief lists today's reminders; the evening one (off until the owner turns it on) lists those that fired
  and were not marked done, and tomorrow's.
- A task has its own tool for this, `tasks.remind`: prefer it for a task.

## Questions the hub asks by itself

After a task with a later due day the hub may offer a reminder for it, with buttons, and an answer to the evening talk
may become a reminder. The hub asks and writes these itself: do not offer the same reminder again. The switches are in
"Settings → AI → Behaviour" (`/settings/ai`).

## Reminders of modules

Some are made by modules themselves, such as the end of a car insurance. The screen keeps them in the tab "From
modules", apart from the ones the owner asked for. They follow the records of that module: change the record there.

## Links

A reminder can also be linked to other records (`links_add`, type `mosaic.reminders/reminder`), so each shows the other.
That is not `ref`: `ref` says what the reminder is about and where its notification leads, and is set when it is made.

## Rules

- `at` is the wall-clock time in the owner's time zone, `YYYY-MM-DDTHH:mm`, with no offset and no "Z". Work it out from
  "Now" in the system prompt: "tomorrow at 10" is tomorrow's date and `T10:00`. If the owner gave no hour, ask.
- Repeats: `{ every: "day" | "week" | "month" | "year", interval?: number, weekdays?: ["MO", ...] }`. "Every Monday and
  Thursday" is `{ every: "week", weekdays: ["MO","TH"] }`; weekdays only go with "week".
- Look the reminder up with `reminders.list` before changing it, never guess an id.
- A reminder about a thing of a module takes `ref: { module, entity, id }`, such as
  `{ module: "mosaic.tasks", entity: "task", id }`, with the id you got from that module's tools. Leave `ref` out when
  you did not look the thing up.
- Putting off a repeating reminder adds one more fire; the series keeps its times.
- A reminder is not held by quiet hours or focus: it arrives at its time. A repeat on weekdays also fires on public
  holidays; only scheduled jobs and automations can skip them.
- A reminder that is late after a long pause still arrives, with a note; the owner does not need to re-create it.
