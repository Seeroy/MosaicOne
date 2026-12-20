# ADR-0030: Skills and an MCP client for the agent

Status: accepted (2026-12-04, proposed 2026-12-03); PyPI, SSE, catalogs and version pins are amended by
[ADR-0062](0062-agent-extensions-tails.md)

## Context

The agent needs to discover skills and connect MCP servers from the interface. Registry and skill formats:

- The official MCP Registry (`registry.modelcontextprotocol.io`, API `v0.1`) is read without a key and is still in
  preview, with no durability guarantee. An entry has `remotes` (Streamable HTTP or SSE, with headers) and `packages`
  (npm, PyPI, OCI and others, with environment variables marked required or secret).
- An Agent Skill is a folder with `SKILL.md`; `name` and `description` are required (64 and 1024 characters), the
  name matches the folder, `scripts/`, `references/` and `assets/` are optional. OpenClaw and Hermes use the same shape
  with their own `metadata` keys.
- The public APIs of skills.sh and ClawHub could not be verified: both refused automated requests. `anthropics/skills`
  is readable through the GitHub API (60 requests an hour without a key).

## Decision

- The hub is an MCP client (`@modelcontextprotocol/sdk`) and installs Agent Skills, in v0.1.
- **MCP servers**: remote ones over Streamable HTTP, and local ones over stdio. From the registry only npm packages can
  be run locally (with Bun, at a fixed version), as the images carry no other runtime; the owner can also enter an
  address or a command by hand. The registry is queried on demand and cached briefly, not mirrored.
- Keys go in headers or environment variables typed in the interface, or come from the server's OAuth; they are stored
  encrypted and never reach the model. Remote addresses pass the same guard as AI endpoints.
- Tools of a server join the agent's tools under a prefix of the server. `readOnlyHint` makes a tool `read`,
  `destructiveHint` `destructive`, anything else `write`. A write shows a confirmation card unless the owner switched
  "ask before writing" off for that server; a destructive one always asks. The switch is the one exception to the rule
  that only reversible writes skip the card, and it is on by default.
- **Skills** come from `anthropics/skills`, from a GitHub folder, from the address of a `SKILL.md`, or from a file
  (`.md` or `.zip`). Only names and descriptions go into the system prompt; the agent reads the body and the other files
  with a tool. A script of a skill runs only after a confirmation card with the exact command, in a process without the
  core's secrets, with a time limit.
- Searching, installing and connecting are tools of the agent in chats with the owner; installing and connecting show a
  card saying what and from where. Job runs get none of the extension tools, nor the tools and skills themselves.
- Third-party servers and skills are trusted at the owner's own risk: no sandbox, version pinning
  beyond the registry's version, blocklist or second factor.

## Consequences

- A malicious server or skill can misuse whatever the hub lets it reach, including files of the machine; the interface
  says so at install. `readOnlyHint` is the server's own claim.
- Catalogs of skills beyond `anthropics/skills` wait until their APIs are verified; their skills install by address.
- Python and container based servers are listed but cannot be started inside the hub.
