# Modules

Installable packages (`.mosaicmod`) with their own data, tools, screens and guides. Trust levels: built-in, trusted
(runs inside the hub) and isolated (its own process; a new package starts so). The owner installs, updates, enables,
disables and removes them in Settings → Modules, where each package shows its signature and every right in plain words.
The Catalog tab there lists the packages of the author: what is new in each, Install and Update; what a module cannot do
without is installed along with it, and nothing updates by itself. Administrators get a notification about a newer
version. Settings → About the hub shows the version of the hub, whether a newer one is out and its release notes; the
hub itself is updated on the server. No tools manage packages. An install the assistant asked for (module_install) or a command on the server started waits
for the owner: the question with the rights comes to Telegram and shows in Settings → Modules under Waiting for your
answer, for a day; nothing is installed before the yes, and with a second factor on only the web can say yes. An isolated module may declare the artifact library or an AI provider of its own: both work only after the
owner presses Allow on its card (second factor code), and Take back stops them at once; the error code is
MODULE_GRANT_REQUIRED. Use get_help with the name of an installed module for its guide. Screens of modules live at `/m/<slug>` and
below it; an open screen asks for fresh data when the module publishes an event or reacts to one.
