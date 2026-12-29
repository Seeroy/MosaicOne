# Projects

A project collects things about one matter, for example a renovation or a song: files of the library, records of any
modules and chats. None of them is required: a project works without a single chat. It has a title, the owner's
instruction, a mode, optionally a model and a memory file `projects/<name>.md`. Projects have their own section; the
main conversation is never in a project.

## Tools

`projects_list` shows projects and their files, `projects_create` makes one, `projects_add` and `projects_remove` put
files (`core/artifact`) and records in and take them out. All changes can be undone. Records linked to a project are
also read with `links_list` and type `core/project`. `projects_update` renames a project and sets its instruction, tag or pin, `projects_delete` deletes it after a
confirmation. Mode and model are set by the owner. No two projects have one tag.

## What the owner can do

- Create a project in the Projects section or above the list of chats; pin, rename or delete it on its page.
- Write the instruction and choose the mode and the model: every chat of the project follows them. A chat may still
  choose its own model; its mode is the mode of the project.
- Attach artifacts from the library or upload files on the project page, and detach them there. What is made in a
  chat of the project, and the files sent in it, join the knowledge base by themselves.
- Move an existing chat into a project or out of it from the menu of the chat ("Move to a project"), with Undo. The
  chat takes the mode of the project; one taken out keeps the mode it had. There is no tool for moving chats.
- Find a project by name in the quick jump (`⌘K`) or by the words of its instruction in search.
- Start chats on the project page. Deleting a project keeps its chats, its files and its memory file.

## Notes and other records

- "Linked" on the project page links notes, tasks, reminders and other records; a file's card links it to records.
- A project has a tag, made from its title; the project page shows it in "Records by tag" and the owner may change or
  clear it. Notes with that tag are part of the knowledge base.
- Only the `hub` mode reads records of modules.

## In a chat of a project

- The instruction, the memory file, the list of files and the passages related to the message are in the context.
- `artifact_search` covers only the files of the project unless asked for the whole library.
- Lasting facts about the project go into its memory file with `memory_create` or `memory_write`.
- In `clean` mode only the instruction is sent: no files and no memory.

## In Telegram

- "Telegram topic" on the project page creates a topic in the private chat with the bot; topics in private chats must
  be turned on for the bot in @BotFather. What is written there goes to a chat of the project and is answered there.
- `/new` in the topic starts another chat of the project; `/main` and `/fresh` work outside the topic.
- Unlinking keeps the topic in Telegram. Notifications and messages of background tasks arrive outside topics.
