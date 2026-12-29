# ADR-0087: A project collects files and records

Date: 2026-12-29. Status: accepted. Amends [ADR-0043](0043-chat-projects.md),
[ADR-0061](0061-project-records-and-telegram-topics.md) and [ADR-0070](0070-record-links.md).

## Context

A project was a group of chats. Records joined it only by a shared tag, artifacts could not be linked to anything, and
the agent had no tool for projects, so the owner had to create and fill one by hand.

## Decision

- The core offers three kinds of records beside those of modules: `core/artifact`, `core/project` and `core/event`
  (a series is one record). They use `record_link` and the `links_*` tools as any other record. A token limited to
  some modules does not see them.
- A project needs no chat. Module records join it by a link; the tag stays as a second way. Files stay in
  `project_artifact`, and a link between a project and a file is refused, so there is one store for each.
- A project takes up to 500 links, any other record 100.
- A tag belongs to one live project: a new or restored project gets a suffix, and changing to a taken tag is refused.
  This amends ADR-0061; projects that already share a tag keep it until it is edited.
- In a `hub` chat of a project the linked records are listed with their type and id. A linkable kind may return `text`
  (at most 8000 characters), which competes for the same passage budget as files, and `files`, the artifacts the
  record holds itself, which `links_list` shows.
- Attended chats and background tasks get `projects_list`, `create`, `add`, `remove`, `update` and `delete`; scheduled
  jobs only the list. Delete needs confirmation. Mode and model stay with the owner. API and tools share one store.
- The library tools gain `artifact_edit`, `artifact_delete` and search by tag and by the day a file was added.
- Projects have their own entry in the navigation; the list beside the chats stays.

## Consequences

Notes, tasks, reminders and events return text. A file attached to a note is listed from the note, not the other way
round: the file does not show the note unless they are linked.
