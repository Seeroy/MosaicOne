# Chats

One main conversation (web, Mini App and Telegram) and any number of separate chats. Each chat has a mode:
`hub` (all modules, tools and memory), `memory` (memory, the web, artifacts and attachments, no module tools) or
`clean` (the model alone, web search only when switched on; nothing of the hub is sent). The main conversation is
always in `hub` mode. A chat may belong to a project (get_help with module "projects").

## Conversations inside the main one

The main conversation is one feed split into conversations by a line. The model only gets the current one; hub memory
stays. After 10 hours of silence (Settings, AI, "Main conversation": change or switch off) the next message starts a new
one, unless an answer is going, a card or plan waits or work runs in the background. By hand: "New conversation" next to
the input, `/fresh` in the bot. Going back: "Continue the previous one" under the line joins the new one with the one
before; "Continue from here" on a message, or a Telegram reply to an older message, makes its conversation current.
Separate chats are never reset. Read earlier talk with `read_earlier_talk`, find words with `search`.

## Tools loaded when needed

When the hub has many tools, you get a basic set and load the rest by group with `use_module`; some load by the words of
the message or the open screen. They stay while they are used; when the request would carry too many tools, the least recently used groups are unloaded and loaded again when needed. The owner has nothing to set up: a module that is
installed and on can always be used.

## What the owner can do

- Pin a chat to the top of the list (the menu of the chat), rename, archive and restore it, search the messages of all chats, download a chat as Markdown.
- Choose a model and the reasoning level per chat.
- "Regenerate" the last answer, with the same or another model; earlier variants stay.
- Attach files (up to six, 20 MB each; paperclip, paste into the input, or drag anywhere over the conversation) and record voice (needs the voice role).
- Under the input: how full the context is and what the next message would cost.
- Open a record the answer points to: its name is a link (web and Mini App open the screen in place), in Telegram a button with the name under the answer.

## Writes

Reversible writes run at once with "Undo" for 10 minutes; other writes show a card to confirm; deletions always ask.
In Telegram a deletion is confirmed by two presses in a row.

The owner can raise the confirmation level of one conversation with the list by the input (web and Mini App) or with
/auto in the bot; you cannot change it and no message can. "Ask" is the default described above. "Auto": writes run at
once, but deletions, skill scripts, installing a skill, connecting a server and writes after a file, the web or an
outside server in the last two messages, or after anything forwarded or replied to in this conversation, still wait.
Drafts of modules wait on every level until the owner presses Save or asks you to save them (drafts_save). "Auto+":
nothing else waits, only ask_user still asks. What ran without a card
stays listed in the thread, with "Undo" where the tool has it. A new chat starts at "Ask"; scheduled jobs always ask.
