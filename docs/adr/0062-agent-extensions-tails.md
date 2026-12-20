# ADR-0062: Extension installation, verification and execution

Status: accepted (2026-12-04)

## Context

ADR-0030 left a race: confirmation cards use one download, then installation downloads again. A skill or
registry entry can change between them.

## Decision

- **What the card showed is what runs.** A preview may carry a pin, a sha256 that is stored with the card and handed
  back to the tool when the owner confirms. `extensions_install` pins the files of the bundle, `skill_run` the files of
  the installed skill (compared on the very copy that runs), `mcp_connect` the plan: transport, address or command,
  arguments, version and fields. A mismatch does nothing and answers `EXTENSION_CHANGED`. Nothing is staged on disk:
  the source is read again and compared.
- **The older SSE transport** is supported for remote servers (`McpTransport.sse`). Streamable HTTP wins when a
  registry entry has both; for an address typed by hand the owner picks. The event stream and the posts go through the
  guarded fetch, the SDK keeps the posts on the origin of the stream. A dropped stream closes the connection instead of
  reconnecting into a session nobody initialized.

- **The connection check runs in the worker** (queue `extensions.mcp-check`). Adding, checking and updating a server
  answer `202` with its id at once. The row keeps the previous status and tools plus the id of the pending check: a
  newer request replaces the older one, whose outcome is thrown away, and a check without an outcome for five minutes
  is shown as stalled. `mcp_connect` tells the model `checking`; `extensions_search` shows the outcome.

- **Skill catalogs** are repositories of GitHub with one folder per skill under `skills/`: `anthropics/skills`,
  `huggingface/skills` and `vercel-labs/agent-skills`; their layouts were read from the public GitHub API on 2026-12-04.
  A catalog that does not answer is named and the others are shown. Left out: `openai/skills` says it is deprecated;
  the search of skills.sh answers 401 without a Vercel token; ClawHub has a public read API, but slugs are not unique
  between authors (its skill route answers 409), its download route documents no way to name the author, and some
  entries are only pointers into GitHub. Skills of all of them still install by a GitHub folder or a file.

- **PyPI packages and `.py` scripts** run. A registry entry with an npm package still uses it,
  otherwise a PyPI one with an exact version is started as `uvx <name>@<version>`; a script runs as
  `uv run --script`, which installs what the script declares (PEP 723) into its throwaway home, as Bun does for a
  script of its own. The rules are the ones of npm and `.js`: the same card, the clean environment, the time limit and
  the process group. uv reads no config files of the machine and downloads no interpreters.
- **Images**: `api` and `worker` (they share the `server` stage) carry the `python3` of their Debian release, pinned
  to its series, and `uv` copied from its image at a fixed version. `web` gets neither. A hub run from the sources needs
  both installed, otherwise the request answers `EXTENSION_RUNTIME_MISSING`.
- **OCI packages stay out**: the hub gets no access to a container runtime.

## Consequences

- Without a running worker a server stays unchecked, which the screen says.
- After a confirmed `mcp_connect` card the conversation goes on before the tools of the server are known.
- A branch that moves or a new registry version between the card and the confirmation costs the owner a second card.
- A call that runs without a card (the "auto+" level of ADR-0047) has nothing to be compared with.
- A malicious PyPI package can do what a malicious npm package can: it runs as the user of the hub and reaches the
  data volume. A source package may also run code while it is built.
- The pin covers what the hub downloads. Dependencies a script or a package resolves while it starts are not pinned.
