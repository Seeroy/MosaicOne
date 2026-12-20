# ADR-0047: Confirmation levels of a conversation

Status: accepted (2026-12-04). The agent may save drafts of modules since
[ADR-0084](0084-saving-drafts-of-modules-in-words.md).

## Context

Confirmation for every irreversible write slows interactive chats. Per-chat Ask, Auto and Auto+ levels are
needed; Auto+ skips cards. The model sees incoming content alongside user instructions, so its actions cannot
reliably be attributed to either source.

## Decision

- A conversation has a level: `ask` (the default), `auto` or `auto_plus`. It is a column of the conversation, read by
  the loop at every call that `ask` would hold, so a level lowered during a run takes hold at once.
- Only the owner changes it: the list by the composer (web and Mini App), by a route that takes a browser session and
  never an API token, or a button under `/auto` in the bot. No tool and no text of a message changes it. A button of the
  bot counts only for the conversation a message would go to now. Every change is in the audit log.
- `auto`: a `write` of the core, of a module or of an MCP server runs at once. A card stays for
  - every `destructive` call;
  - tools marked to keep it: `skill_run`, `extensions_install`, `mcp_connect`;
  - every write of a run that answers content somebody else wrote (below).
- "Content somebody else wrote" is what the core can tell, not what influenced the model: the owner's last own message
  carries a file or is forwarded in Telegram (the text, a file or a voice message), or a tool that brings such content
  in has been called since that message: web search, pages, feeds, sources, `read_attachment`, `artifact_read`,
  `artifact_search` and the reading tools of MCP servers. The flag holds for the rest of the run and for the runs that
  decided cards start, until the owner writes again.
- `auto_plus`: no card at all, the ones above included, and a plan does not wait for approval. `ask_user` still asks, and
  holds back the other writes of its step: it is a question, not a confirmation. Turning it on shows one warning, on the
  web and in the bot: the agent will delete and run without asking, also when a foreign page or letter prompts it.
- Jobs and every other unattended run, and the conversation of a job, always ask (ADR-0015). The level has no effect on
  them and cannot be set there.
- What ran without a card is stored on the call (`withoutCard`): the thread keeps its line unfolded and marked, with
  "Undo" where the tool is reversible, the bot lists it under the answer, and the audit entry says so. The level is
  marked by the composer and under every answer of the bot while it is not `ask`.
- A new talk starts at `ask`: a new chat has that level, `/new` in the bot also puts the conversation left behind back
  to it, and a change of the current part of the main conversation resets it too (ADR-0048).

## Drafts

- The drafts of the agent are its pending tool calls, so under `auto` and `auto_plus` they are never made: the call runs.
- Drafts of modules (`module_draft`, ADR-0027) stay as they are. They belong to no run and no conversation, many come
  from imports and automations, and by that ADR nothing saves one but the owner. A tool whose purpose is to put a draft
  still puts it.
- Cards that already wait are not decided by raising the level. Buttons of views, module screens and quick capture are
  the owner's own presses and keep their policy, as do the questions about a spending limit.

## Consequences

- `auto` is a convenience, not a defence against prompt injection. Foreign content that reached the context earlier (the
  history, a digest of a job, memory, notes, an imported calendar, a read tool of a module) is not recognised, nor are
  words the owner pasted by hand. Modules cannot declare that a tool of theirs brings such content in.
- `auto` asks more than one might expect: after a web search or a file the writes of that turn are cards again.
- Under `auto_plus` a foreign page or letter can make the agent delete data, run a script of a skill, install a skill or
  connect a server. Nothing else stands between them but the model; the owner accepts this.
- An MCP server with "ask before writing" switched off keeps running its writes at once at every level (ADR-0030).
- Network reads are not free of risk either: `web_fetch`, `web_search`, `feed_read` and `source_search` send what the model wrote. Once a run has read something private they open only addresses the owner typed or an earlier network answer of the same run returned, and cap the search text; a job starts in that state. This narrows the exfiltration path of an injected page, it does not close every channel.
