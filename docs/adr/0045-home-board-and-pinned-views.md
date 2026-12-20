# ADR-0045: The home screen is a board and any chat view can be pinned to it

Date: 2026-12-04. Status: accepted.

## Context

Home has fixed sections and reorderable optional widgets. Owners need separate mobile and desktop layouts and
the ability to pin views from chat.

## Decision

- The screen is one board of widgets. Everything on it can be moved, resized and removed. Widgets come from the core
  (one registry of ids and sizes in `packages/agent`, their looks in the web app), from the module slots `home.widgets`
  and `home.side`, and from the owner.
- A placement is an id, a width in columns and a height in row units, zero meaning as tall as the content. A wide screen
  and a phone have separate layouts. A layout the owner never touched is not stored: it is computed on every read, so
  it follows the installed modules, and "reset" simply forgets the stored one.
- The state stays in the JSON of `home_setting`, now with a version. The earlier list of chosen widgets is converted
  when read, so no data migration is needed and nothing the owner chose is lost.
- A change sends only the parts it touches. "Undo" sends the earlier value of the same parts, so there is no history
  table. Edits of one owner are serialized with an advisory lock.
- A widget of the owner is a view id, its params and a title (step one of own widgets). It is data plus UI schema
  (ADR-0004): the api renders it through the same `show_view` loader under the owner's context, without a model, and its
  buttons run under the usual write policy.
- A view is pinned by the button under it in a chat, which names the tool call, or by the agent tool `home_add_widget`
  (`write`, reversible). The same view with the same params is one widget.

## Consequences

A module needs to declare nothing for its views to be pinned. A widget of a switched off or removed module keeps its
place and comes back with the module. Free placement with gaps is not offered: the order and the sizes decide where
things land. Later steps of own widgets can add more kinds of sources to the same list of own widgets.
