# ADR-0075: Module tool file results

Date: 2026-12-05. Status: accepted. Extends ADR-0016.

## Context

Module-generated artifacts lack chat file cards and Telegram attachments. Reports therefore send users to the
library.

## Decision

- A module tool may answer with `artifact: { id }` beside its data. The chat draws the card and Telegram sends the file,
  the same way as for the core tools.
- The module runtime checks the pointer before anyone reads the answer: it stays only when the artifact belongs to that
  module and to the owner of the call, and its title, kind and version are taken from the library. Any other value of the
  field is removed.
- The core recognises a module tool by the dot in its name. Core tools and MCP tools have none.

## Consequences

- No change of the module contract's types: the field is a plain part of the tool's output.
- A tool that makes a file leaves something behind, so it is not a `lookup`.
- A module cannot put a file of the owner or of another module into the conversation.
