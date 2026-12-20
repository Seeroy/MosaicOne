# ADR-0043: Chat projects

Date: 2026-12-04. Status: accepted.

## Context

Chat projects need shared instructions, model and mode, artifact and tagged-note knowledge, and
`projects/<name>.md` memory. Context retrieval budgets, inheritance and deletion need rules.

## Decision

**Retrieval without a model.** The words of the owner's message are cut to rough stems and matched against the search
text of the attached artifacts. The best passages, at most about 3k tokens and 15% of the window, go in front of that
one user message. They are not part of the system prompt, so the text of a file never ranks as a rule and the cached
prefix stays stable, and they are not stored in the history. The newest 40 file names are listed in the project block,
and `artifact_search` covers only the project unless the model asks for the whole library.

**Inheritance.** The instruction and the model are read from the project on every run; a model chosen for a chat wins
over the model of the project. The mode is copied onto the chats, because every reader of a conversation already looks
at its own mode: changing it on the project rewrites the chats without moving them in the list, and a chat of a project
cannot change it by itself. A clean chat gets the instruction only, with no files and no memory.

**Memory file.** The path is reserved when the project is created, as a Latin transliteration of the title with a
number if taken, and is kept on rename. A new project never takes the path of an older one, deleted ones included.
The file itself appears when somebody first writes it, through the ordinary memory tools and their write policy.

**Files join by themselves.** An artifact made in a conversation of a project, the hidden one of a background task
started there included, is attached when it is made. A file of the owner is attached when a message carries it, so an
upload dropped from the composer is not. Moving a chat in does not attach what it already has.

**Deletion** is soft and can be undone. The chats read as ordinary ones, the artifacts and the memory file stay.

**Membership.** A chat enters a project when it is created, or the owner moves it in or out later. Moving in gives it
the mode of the project, moving out leaves the mode it has, and neither moves it in the list. The main conversation
never belongs to a project, which the database checks.

**Records of modules**, notes first, join the knowledge base by the tag of the project
([ADR-0061](0061-project-records-and-telegram-topics.md)).

## Consequences

Retrieval finds words, not meaning: a question phrased differently from the file relies on the model calling
`artifact_search` or reading a file. A file without extracted text is found by its title alone. Semantic search can
replace the stems behind `ProjectSource.documents` without changing the rest. Telegram topics of projects came with
[ADR-0061](0061-project-records-and-telegram-topics.md).
