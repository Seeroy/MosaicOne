# ADR-0036: An import shows what it holds and adds it after one yes

Status: accepted (2026-12-03).

## Context

Keep and Telegram Saved Messages exports can contain thousands of records. A draft per record exceeds review and
draft limits. Parsing needs a queue, which the SDK does not expose to modules.

## Decision

- **One preview, one yes.** The file is read into staging tables of the module. The owner sees the counts (new,
  imported before, trashed, empty, attachments) and a few titles, then confirms or cancels. Nothing becomes a note
  before that. The import is started by the owner on a screen, not by the agent, and has no tool.
- **The module's own events are its queue.** The route moves the import on, publishes `notes.import_requested` and
  answers `202`. The worker delivers it back to the module; the bus repeats it after a crash and the handler locks the
  row, so a repeat does nothing twice. A module needs no new SDK capability for a long operation.
- **The file arrives in pieces** of 3 MB through the module's own routes, 100 MB at most, and is deleted once read.
- **Archives are read in memory only.** Paths that climb out of the archive refuse the whole file; the entry count,
  the size of an entry and the total are checked against the declared sizes before anything is inflated.
- **A ledger of imported keys** (Keep: the creation time in microseconds; Telegram: message id and time) outlives the
  notes, so the next export adds only what is new and does not bring back a note the owner deleted.
- Text and, since notes 0.5.0, the files lying in the zip are carried over. A Telegram export of any chat but "Saved Messages" is refused: those are other people's
  words.

## Consequences

A deleted note cannot be re-imported from the same record; the faq says so.

Files go into the artifact library of the owner through `ctx.artifacts` (`permissions.artifacts`), one by one after the
notes are committed, so a run cut short goes on where it stopped (at the cost of one possible duplicate file). A file is
20 MB at most, 300 MB unpacked together; programs are left out. A note remembers its files in its own table; deleting a
note keeps them in the library. Notes imported by an earlier version get no files on a repeated import.
