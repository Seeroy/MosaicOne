# ADR-0069: Tools on demand

Status: accepted (2026-12-05). Amends [ADR-0012](0012-main-conversation-and-chats.md) and
[ADR-0050](0050-ask-the-search.md) in what a request carries.

## Context

Sending every enabled tool consumes context and reduces selection accuracy. Providers cap tool lists: 128 in
[Azure OpenAI](https://learn.microsoft.com/en-us/azure/ai-services/openai/quotas-limits), 128 function declarations in
[Gemini on Vertex AI](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/model-reference/function-calling), and
DeepSeek [announced 128](https://api-docs.deepseek.com/news/news0725). Long before the cap the choice gets worse:
Google advises an [active set of 10 to 20](https://ai.google.dev/gemini-api/docs/function-calling), Anthropic reports
that accuracy [degrades past 30 to 50](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool).

Core-managed deferred loading works across providers.

## Decision

- Tools are loaded by **group**: a module (the slug in the tool's name), an MCP server (`mcp_<key>`), or a rarely needed
  part of the core: `calendar`, `jobs` (jobs and starting background tasks), `themes`, `studio`, `home`, `extensions`.
- The **base** is always sent: plan and question, memory, artifacts, files and pictures, web, search, help,
  `draft_edit`, the tools a kind of run adds (`task_checkpoint`, `job_digest`), running installed skills.
- **Threshold.** When the tools of a run are at most 50 and at most about 12k tokens, all are sent and nothing else
  changes. Loading costs a model step whenever the words of a request do not name its group, and small lists are inside
  the range models handle well. The memory and clean chats and a scheduled job of a hub with the built-in modules stay
  under it.
- Above it the system prompt lists **every group in one line**, in a fixed order, followed by the ids loaded now. The
  guides (`SKILL.md`) of loaded groups are in the prompt; a group loaded during a run brings its guide in the result.
- **`use_module`** loads groups. Its kind is `read`, so it needs no card and works in runs that may only draft.
- **Without a model** groups are loaded by what the request already shows: the card or draft replied to, the screen the
  message was written beside, the records of the project, then the words of the message, the notification replied to,
  the project's title and instruction and the steps of the stored plan. Words are matched against the keywords of a
  group by their beginnings (shorter than four letters whole); a module adds its own with the optional manifest field
  `keywords`, and the words of its name count without it. Loading by words stops at 80 tools.
- A loaded group stays until the **part of the conversation** ends (ADR-0048) or until room is needed (see the cap
  below); a separate chat and a background task keep it for as long as they live, a scheduled run for itself. Joining a
  part to the previous one merges the lists. The stored list is ordered by use, least recently used first: loading or
  calling a tool of a group moves it to the end.
- The list **grows at its end**: base, `use_module`, groups in the order they were loaded. `show_view`, whose
  description names the views of loaded groups, goes last. Provider prompt caches keep the longest common start.
- **At most 128 tools** are ever sent, to every provider: one number is simpler than a table per kind, and no model
  works better with more. A group that does not fit
  **unloads the least recently used groups**, whole and only as many as needed, and the result of `use_module` names them
  in `unloaded`. Groups pointed at, requested in the same call, loaded or used in the current run are never unloaded, so
  one answer cannot thrash; when nothing else can go the group is refused with the reason (`noRoom`) and the model is
  told to finish with what is loaded, never to ask for a new conversation. Words and a call of a hidden tool unload by
  the same rule. A group too big for any request (a large
  MCP server) is cut to the room left, and the result says how many were left out.
- A model that **calls a tool which is not loaded** (it saw the name in the history or in a guide) gets nothing run:
  its arguments were written without the schema. The group is loaded and the model is told to call again.
- **Cards, undo and replies do not depend on what is loaded.** Deciding a card, undo and screen buttons use the whole
  host in `api` and `worker`; only what the model is sent is narrowed. A later run that must go on from a card loads its
  group from the reply or from the stored plan, or the model asks for it.
- **Question to the search** has three steps and none to spare for loading: when its reading tools exceed 50, it takes
  those of the modules the question names first and drops the rest; `search` still finds things of every module. It does
  not get `use_module`.
- Runs without tools (summaries, titles, memory tidy, sorting an answer, `ctx.ai`) and home widgets, which compute
  without a model, do not change.
- Two safe trims on the way: the JSON Schema of the params in `show_view` loses `$schema` and `additionalProperties`,
  and tool schemas lose the `pattern` spelled out next to the formats `uuid`, `date`, `date-time` and `email`
  (arguments are still checked by Zod).

## Consequences

- A request whose words name no group costs one extra step, and the first request after loading misses the cache from
  the first new tool on.
- Keywords decide only what comes for free; a wrong guess costs tokens, a miss costs a step. They are never a policy.
- The estimate of the context filled counts what is sent at the start of a run; groups loaded during it are not taken
  back out of the history already chosen.
- The quality on small models still must be measured with the evals against a real model.
