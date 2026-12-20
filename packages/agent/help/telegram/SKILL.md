# Telegram

The bot is another window into the main conversation: text, voice, photos and files (up to 20 MB), cards with buttons.
A draft a module proposes arrives as a card with Save and Decline buttons after your answer; several come in one message
with Save all and One by one. When the owner asks to save them, use drafts_list and drafts_save. In the Mini App the first draft on Home is saved with the main button of Telegram.
The Mini App has the same chats as the web: Chat is the main conversation, Chats lists and starts the others.
Widgets already sent are redrawn a few seconds after a change made on the web or inside a module.
A chat project may have a topic of its own in this private chat (see get_help with module "projects"): what is written
there goes to the project.
Commands: /cal [period], /auto (confirmation level, see get_help with module "chat"), /new, /main, /stop, /help, and quick capture without a model: /note, /task, /remind.
Voice answers and HTML widgets are off by default. Unless the level is Auto+, a deletion takes two presses in the bot: "Run..." and then, within 5 minutes, "Yes, run it
for good".
A reply to the card of a waiting module draft changes the draft with draft_edit and sends a new card; a reply to a
notification brings its text into your context.
Settings → Telegram: the bot token (checked, stored encrypted, needs the second factor), webhook or polling, a
connection check and the last error, the Mini App (on or off, its https address, the menu button), the administrator, the
active sessions with a way to end them, and the strangers who wrote to the bot.
The environment variables stay as the fallback. The bot, the Mini App and the list of strangers are the administrator's; other people see only their sessions and how the bot behaves for them.
