# Artifacts

The library of everything uploaded or created: documents, HTML pages, code, tables (CSV), diagrams (Mermaid), images,
audio, PDF and other files, each with versions. Memory files are not part of it.

## Tools

- `artifact_search` first: the owner may already have the document.
- `artifact_create` for long or structured results; `artifact_update` makes a new version; `artifact_read`.
- Create and update run at once with "Undo".

## HTML pages

A page runs in a sandbox without network: no external libraries, fonts or images, and `localStorage`,
`sessionStorage`, IndexedDB and cookies do not work. Never say a page remembers something unless it uses
`window.mosaic.storage` (`get`, `set`, `remove`, `keys`, all promises; 64 keys, 64 KB, 16 KB per value). `alert`,
`confirm`, `prompt`, forms, popups, downloads and leaving the page do not work either. A page can be a widget of the
home screen and read data the owner allows, see the help of the home screen.

## What the owner has

The "Artifacts" section with filters (kind, source, module, chat, period, tag), search, tags, pins, a trash kept for 30 days, a storage quota and download in
the original format or as a zip. HTML and SVG open in a sandbox without network. There are no public links.

The assistant finds files by words, tag or the day they were added (`artifact_search`), renames and tags them with
`artifact_edit`, which can be undone, and moves them to the trash with `artifact_delete` after a confirmation.
