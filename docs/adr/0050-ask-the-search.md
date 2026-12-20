# ADR-0050: Natural-language search answers

Status: accepted (2026-12-04).

## Context

Keyword search fails when users remember a concept but not its wording. Users need brief answers with source
links without adding a chat turn or exposing write tools. Vector search is separate.

## Decision

- A **question to the search** is a cut down agent: the ordinary agent loop with at most 3 steps of tools and one
  closing answer, no conversation, no history, no memory block in the prompt, no plan and no question back.
- **A new model role `search`.** Without a model of its own it uses the role `fast`, then `chat`. `ai_usage` records
  the role that was actually asked, with the source `search:<question id>`. A model without tool calls is refused with
  `AI_SEARCH_NO_TOOLS`.
- **It can only read, and code makes sure of it.** The tool host is built from an allowlist of names (`search`,
  `memory_read`, `artifact_read`, `calendar_list`) and keeps only specs of kind `read`. The loop also runs with
  `draftOnly`. A question has no conversation, so confirmation levels (ADR-0047) never apply to it. Web tools and
  module tools are not offered: `read` of a module tool is the claim of its package, and some such tools keep drafts.
  Module data is seen only through what the module's search provider returns.
- **Links come from the server.** The model sees numbered finds, never screen paths. The answer cites numbers; the
  server renumbers them, drops unknown ones, removes markdown links, markup and app paths, and keeps a bare web address
  only when it literally occurs in what the tools returned. The answer is plain text of at most 600 characters.
- **Found content is data.** The prompt says so, and the limits above hold even when the model is talked over: the
  worst outcome is a wrong couple of lines.
- **Private sections.** The owner can keep from the model each core section of the search (chats, artifacts, calendar,
  memory, jobs) and each module that has a search provider. All are shared by default. A hidden core section is not
  queried and its reading tool is not offered; finds of a hidden module are dropped before the model. The setting
  (`search_setting`) covers questions to the search only.
- **A queue, not a stream** (AGENTS.md rule 6). The api answers `202` with an id, the worker runs the question from the
  queue `search.ask`, the web polls. The answer is a couple of lines that is only final after the links are checked,
  so there is nothing worth streaming. Question and answer live in the job for 15 minutes and nowhere else; tool calls
  are not stored. A question has 90 seconds.
- **Spending limits** work as in the chat: past a limit the api asks for a confirmation of this question.
- The endpoints are for signed in sessions only, API tokens cannot ask.
- **Without a model** the ordinary search is untouched, and the button in the command palette says why it cannot ask.

## Consequences

- Hiding a section hides a source, not every copy of its content: a file attached in a chat is also an artifact, and a
  module may put events into the calendar. Ordinary search, chats and jobs are not affected by the setting.
- Questions about module data are only as good as the snippets of its search provider.
- A question can be taken back until it is answered: the api leaves a mark in Redis, the worker looks for it before
  and while it answers and cuts the model request. Money already spent stays spent. Closing the palette alone only
  stops watching.
- A restart of Redis loses questions in flight, which the owner can ask again.
