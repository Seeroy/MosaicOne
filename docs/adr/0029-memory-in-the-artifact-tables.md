# ADR-0029: Memory files live in the artifact tables, apart from the library

Status: accepted (2026-12-03). Completes ADR-0016 and ADR-0018.

## Context

ADR-0018 defines memory as `document` artifacts in a Memory collection. The implementation uses `memory_file`
and `memory_file_version`; migration needs visibility and storage rules.

## Decision

- A memory file is an `artifact` of kind `document` with `memory_path` set (unique per owner) and the
  `always_in_context` flag. The path is also its title. Its versions are `artifact_version` rows.
- `memory_path` is the collection mark. `ArtifactService` never returns or changes such a row: not in the library,
  search, trash, quota, zip, `artifact_*` tools or `ctx.artifacts`. Memory is reached only through `MemoryFolder`, so
  the `memory` token section and the `memory.shared` module grant stay the only ways in.
- The text of memory versions is kept in Postgres only (`text_content`, storage key `inline/...`, no object in the
  store). A file is at most 20 000 characters, memory has to work when the object store does not, and a SQL migration
  can then move the data in one transaction.
- The history of memory is never collapsed and a deleted file does not expire from the trash: writing the same path
  again revives it with its history. "Delete all data" removes the rows.
- Migration `20261203190000_memory_artifacts` copies files and versions keeping their ids (an old "Undo" still finds
  its version), adds one version to a file whose text no version holds, checks the copy and only then drops the old
  tables.

## Consequences

- One storage model for documents and memory, with the same version rows, without widening the rights of the
  `artifacts` section.
- Memory does not count towards the artifact quota; the database backup covers it.
- Showing memory inside the "Artifacts" section, if wanted later, needs an explicit rights decision.
