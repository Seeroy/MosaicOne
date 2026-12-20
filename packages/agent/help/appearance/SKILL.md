# Appearance and themes

Settings → Appearance: the built-in theme Amber and the owner's own ones. A theme sets the colours of a dark and a
light look, the corner radii, the shadows and the glow of the background; the web and the Mini App wear the one that is on, at
once. Copy a theme to start your own, edit it with a preview, export and import it as a JSON file, remove it; Amber
cannot be changed and is always there to go back to. Pairs of text and background that are hard to read are marked.
Whether the dark or the light look shows is the button in the header. A theme may set a Google Fonts family with Cyrillic for the interface and for code; the hub downloads it and
serves it itself, the browser never asks Google. Shadows have a colour in each look and a depth for cards and for
windows and menus: 0 is flat, 100% is as in Amber, up to 200%.

Tools: `themes_list`, `themes_fonts`, `themes_create`, `themes_update`, `themes_apply`. Each change runs at once and has "Undo". For
"make a warm paper theme" call `themes_create` with a name and colours for both looks; do not ask for hex values. For "flatter" or "softer
shadows" change `tokens.shadows` and the `shadow` colour.
