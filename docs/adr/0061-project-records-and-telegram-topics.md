# ADR-0061: Project knowledge and Telegram topics

Date: 2026-12-04. Status: accepted. Amends [ADR-0043](0043-chat-projects.md) and
[ADR-0012](0012-main-conversation-and-chats.md).

## Context

Project knowledge currently includes only artifacts. ADR-0043 left project notes out because modules cannot
expose project records to the domain-neutral core.

## Decision

**A project has a tag.** It is made from the title when the project is created (lowercase, without `#`, 30 characters),
is kept on rename, and the owner may change or clear it. Filing a record under a project is giving it that tag, with
whatever tags the module already has, so the core keeps no links into the data of modules.

**Modules offer tagged records.** `ctx.knowledge.register({ id, records })` answers
`{ userId, tag, words, limit }` with `{ records: [{ id, title, text, path? }], total }`, most recently changed first.
With words, only the records that hold any of them. The core asks every active module side by side, over RPC for an
isolated one, and a provider that fails or takes more than three seconds adds nothing. No permission is needed: like a
search provider, the module reads only its own data, and gets the stems of the owner's message as it gets a search
query. `notes` registers one.

**Where they go.** In a chat in the `hub` mode, and in the steps of a background task started there, the titles of the
records are listed in the project block, their passages compete with those of the files for the same budget, and the
model is told the tag so that what it saves about the project joins it. The `memory` and `clean` modes send no data of
modules. The project page lists the records of the modules the caller may see.

## Consequences

Two projects with one tag share their records, and a new project takes in what already had its tag. A record is found
by the stems of words, as files are. A module that keeps no tags has nothing to offer.

## Telegram topics

The Bot API has topics in the private chat with a bot (`createForumTopic`, `message_thread_id`), once the owner turns
them on in @BotFather. Projects get them; other chats keep `/new` and `/main`.

**A topic is made on request**, by a button on the project page, one per project. The project keeps the thread id and
the id of the chat the topic talks to. The bot asks `getMe` each time and refuses with `TELEGRAM_TOPICS_OFF` while
topics are off. Unlinking forgets the two ids; the topic and its history stay in Telegram.

**Routing follows the update.** A middleware keeps the topic of the update in the asynchronous context, and an API
transformer adds `message_thread_id` to every `send*` call to that chat that names none, so the streamed answer,
cards, files and errors land in the topic without each sender knowing about topics. The conversation of a message in a
project topic is the chat of the topic; a new one is made when that chat was archived or moved away. `/new` starts
another chat of the project, `/main` and `/fresh` only say that they work outside the topic, and a reply inside it
never continues a part of the main conversation. A topic with no project behaves as the chat outside topics, but is
answered inside itself.

**Not covered.** What the hub sends by itself (notifications, results of jobs, messages of background tasks, also
those of a task started in a topic) arrives outside topics. Renaming a project does not rename its topic. None of this
has run against a live bot yet.

