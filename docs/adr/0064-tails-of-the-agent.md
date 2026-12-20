# ADR-0064: Agent confirmations, replies and retry scheduling

Status: accepted (2026-12-04). Amends [ADR-0024](0024-telegram-chat-channel.md),
[ADR-0027](0027-module-drafts-in-their-own-table.md), [ADR-0031](0031-telegram-messages-with-buttons-from-api.md),
[ADR-0047](0047-confirmation-levels.md), [ADR-0048](0048-fresh-context-in-the-main-conversation.md),
[ADR-0052](0052-the-agent-asks-and-suggests.md) and [ADR-0054](0054-the-agent-retries-a-failing-model.md).

## Context

Open issues include module drafts at different confirmation levels, detection of untrusted content, Telegram
confirmations and replies, delayed questions and retries holding worker slots.

## Decision

### Drafts of modules and the levels

No level saves a draft of a module, "Auto+" included. A draft belongs to no conversation (ADR-0027): modules make them
from imports and automations too, so the level of one talk has nothing to say about them. What was inconsistent was
the words: the prompt now says such a draft waits on every level and is never reported as saved, and so do the level
descriptions in the web app and the bot.

### What "auto" takes for somebody else's words

A write asks when any of these holds: the owner's last own message or the one before it, in the same part, carries a
file or quotes (a forward, a reply to a notification or to a module draft); a quoting message sits anywhere earlier in
the part; a tool that brings content in ran since the message before the last one, in this talk or in a job or a task
that reported into it. `read_earlier_talk` counts as such a tool when the earlier parts quote somebody.

Not detected, and a documented limitation: what an answer older than the previous exchange read from the web, the
memory files and notes, reading tools of modules, events imported into the calendar, and text the owner pasted by
hand. Treating any of these as foreign would turn "Auto" into "Ask" for most talks, and pasted text cannot be told
from typed text.

### A deletion in Telegram

A destructive call and a destructive module draft are confirmed in the bot by two presses. The first one is
remembered by the api for five minutes, per owner and per call (or draft revision); the second button stands below the
way back, and a press of it runs only while that memory is there, and uses it up. A single forged or stale callback
runs nothing. Operations that ask for the second factor are not tool calls and still never start in
Telegram.

### Replies in Telegram

- A reply to the card of a module draft that waits, in a conversation in the "hub" mode, gives the run the draft's
  fields and, for a draft of an entity, the tool `draft_edit`. It replaces the payload of that one draft after the
  module's check and saves nothing; which draft it is comes from the replied message, never from the model. It runs
  without a card, like the module tools that put drafts, and is audited. The new card is sent and the old ones lose
  their buttons. The card of a write pressed on a screen cannot be changed.
- A reply to a notification gives the model its title and text, redacted, cut and marked as data.
- A card of the agent replaced because of a reply loses its buttons in the chat.

### A run that waits for its provider

The wait stays in memory, as in ADR-0054, so the countdown, "Stop" and the stored state of the run do not change. While
a run waits, the worker opens one more consumer of its queue and closes it when the wait ends; that consumer finishes
what it has taken by then. A process holds at most eight such extra slots. A delayed job was the other way: it would
need the whole state of the loop (messages with files, provider state, meters) written down and read back, for a wait of
seconds.

### When a question after a write reaches Telegram

The question was held for a fixed 20 seconds so that it would not overtake the answer. It is now due after 2 seconds,
and the delivery holds it only while Telegram is still showing an answer of the owner: a run it follows is going, or
ended less than a minute ago and the chat has not yet said it showed everything. A question is never held this way for
more than 15 minutes, so a lost mark cannot swallow it.

A write a background task makes on its own raises no question: nobody has just recorded anything. A card of a task the
owner confirms is the owner's record and asks as usual.

## Consequences

- ADR-0024 and ADR-0031 no longer send the owner to the web for a deletion.
- "Auto" asks more often in a talk where something was forwarded, until a new part begins.
- After a wait the worker may briefly work on more runs than it has slots.
- Jobs and background tasks have pollers of their own, which lend nothing.
