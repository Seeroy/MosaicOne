# ADR-0048: Context segmentation in the main conversation

Status: accepted (2026-12-04). Amends [ADR-0012](0012-main-conversation-and-chats.md).

## Context

The main conversation persists indefinitely. Old messages and summaries fill context and distract from new
topics. It needs named chats or distinct conversation segments.

## Decision

- The main conversation stays one feed. A conversation inside it is a **part**, separated in the feed by a line. There
  are no titles, no list of parts and no new entry among the chats. Separate chats and conversations of jobs have no
  parts and are never reset.
- Every message belongs to one part. The first part is "no part" (`message.part_id` is null), so existing data needs no
  rewrite; later parts are rows of `conversation_part`. The conversation keeps the id of the current part.
- **The prompt of a run holds only the messages and the summary of the part its message is in.** Hub memory, modules,
  and tools are unchanged. Each part keeps its own summary.
- **Silence.** When the owner writes to the main conversation and the part has been quiet for longer than their setting
  (10 hours by default, 1 to 720, or switched off), the message starts a new part. The silence is counted from the last
  message of the talk itself (results of jobs do not count) or from the moment the owner moved to the part, whichever is
  later. Results of jobs that arrived since the talk stopped, within the same window, move into the new part, so a
  morning digest can be asked about.
- **Nothing is reset in the middle of something:** a run that is queued or going, a card of this part that waits (a plan
  and a question are cards; one ignored for 14 days is forgotten), or work of the part that went on in the background
  (looked back for one hour, as is a run that never finished).
- **By hand:** "New conversation" in the composer and `/fresh` in the bot (`/new` still starts a separate chat). A part
  with nothing in it is already new. It is refused while an answer is being written.
- **Continuing.** There is one current part. "Continue from here" on a message, a Telegram reply to a message of an older
  part, and a decision on a card of an older part make that part current: the next messages join it, and its context is
  everything that part ever held, wherever it sits in the feed. Parts in between are not included. It continues the whole
  part, not the talk cut at the chosen message: there is still no branching.
- **"Continue the previous one"** under the line of a new part joins the new part into the one before it, including what
  was already said in it. It is the undo of a start that was not wanted.
- A reply in Telegram is resolved through `telegram_run_message`, which maps the owner's messages, the answers and the
  cards to their runs. The result of a job leads to the message it left in the conversation, a card of a background task
  to the talk that was going on when it was proposed. A notification, and the status message of a background task, are
  matched by the Telegram id kept on them and lead to the talk that was going on at their time.
- A reply to something said or proposed in the main conversation also leads back there from a chat started with `/new`.
  A reply to a notification or to the status of a task does not move the owner out of such a chat.
- **A reply to a card that still waits asks for a change.** The message carries the tool and the input of the card, and
  the model is told that calling the same tool again replaces it. The new call goes through the ordinary write policy;
  once the run has made it, the old card is declined (and audited). Without a new call the card stays as it was. This
  covers the cards of the agent's own calls, not the drafts of modules (ADR-0027), which are edited on their screens.
- **Referring back.** When the main conversation has anything outside the current part, the run gets one read tool,
  `read_earlier_talk`, whose description tells the model that earlier parts exist; it pages back through their messages.
  Finding by words stays with `search`. No part of the old talk is put into the prompt unasked.
- Whatever holds only for the talk in progress is dropped when the current part changes, in one function
  (`resetTalkState` in `packages/agent/src/prisma/parts.ts`): the stored plan and the level of confirmation, which goes
  back to `ask` (ADR-0047).

## Consequences

- The cost of an answer after a break no longer depends on how long the hub has been used.
- The model does not see yesterday's talk unless it asks for it; lasting facts belong in memory.
- Feed, search and export are unchanged apart from the lines between parts.
- Background work that finishes after the owner moved on reports into the part that started it.
- Deleting history by period removes the summaries of parts and the parts left empty.
