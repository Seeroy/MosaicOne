# ADR-0084: Batch module drafts and natural-language saving

Date: 2026-12-07. Status: accepted. Changes [ADR-0027](0027-module-drafts-in-their-own-table.md) and
[ADR-0047](0047-confirmation-levels.md).

## Context

A module created seven drafts from screenshots, but Telegram announced only one at a time. An unanswered draft
blocked later ones for up to 14 days. The agent referred to missing cards and could not save drafts on request
because ADR-0027 requires a button.

## Decisions

**Every draft reaches the bot.** A draft makes a notification unless one of its module is still on its way. The message
shows all drafts of the module the bot has not shown yet: one as its card, several as one list with "Save all" and "One
by one". The list waits until the answer being told in Telegram is over (at most 15 minutes), as questions of the hub do.
There is no "next draft" after a decision any more.

**"Save all" saves what was listed.** The drafts of a list are those that carry its message id; the button carries a
fingerprint of their ids and contents. If any of them changed or was decided elsewhere, the list is drawn again and
nothing is saved. What a module fails to save keeps waiting with a card of its own. A reply to a list of several edits
none of them.

**The agent may save drafts when the owner asks.** `drafts_list` and `drafts_save` are given to runs with the owner
present, never to jobs and background tasks. `drafts_save` is an ordinary write: a card in "Ask", at once in "Auto" and
"Auto+". Its card lists the drafts and is pinned to their contents. Only records a module proposed are saved this way; a
write or a deletion pressed on a screen is still decided by its own button. Every saved draft is audited with the
agent as the actor.

**In "Auto" only the owner's last message counts as foreign content for `drafts_save`** (`ownWordsDecide`). By the
general rule (ADR-0064) a screenshot in the message before keeps a card, and drafts come from screenshots most of the
time, so "save everything" would never run at once. A file, a forward or a reply to a card in the message itself, and a
tool that brought foreign content in during the run, still keep the card.

## Consequences

- A draft may hold words of somebody else, such as an imported letter. In "Auto" such words, read in an earlier turn or
  by `drafts_list`, could talk the model into saving drafts the owner did not mean. What can be written is limited to
  drafts already waiting, and nothing is deleted by it; the owner accepts this.
- A saved draft has no "Undo", as before.
- Cards in the chat are not redrawn when the agent saves their drafts; a press on one says it is already decided.
