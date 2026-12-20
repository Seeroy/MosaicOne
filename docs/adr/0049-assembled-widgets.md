# ADR-0049: Widgets assembled from read tools and a declared substitution language

Date: 2026-12-04. Status: accepted; extended by ADR-0060 (arithmetic, joins, cancellation, no model calls).

## Context

ADR-0045 pins existing views, but users also need custom widgets combining read tools. Widgets must refresh
without a model, access only the owner’s data and execute no generated code.

## Decision

- An assembled widget is data in the same JSON of `home_setting`, in a list of its own beside pinned views: a title, a
  schedule, up to four calls of read tools with their arguments, and up to six blocks. No migration is needed, and the
  export and deletion of the owner's data cover it as they cover the rest of the main screen.
- A block is one of `number`, `progress`, `list`, `chart` and `text`. It is turned into a card of the UI schema
  (ADR-0004) with no buttons, no links and no markup of its own.
- The substitution language is closed and checked by Zod:
  - a path is names and indexes joined by dots, at most eight; only own properties of plain data are read, and
    `__proto__`, `prototype` and `constructor` are refused;
  - a number is the value at a path or `count`, `sum`, `avg`, `min`, `max` over a list there, optionally divided;
  - a filter is a path, one of nine fixed operators and a literal or a date; a list is sorted by one path;
  - a text substitutes `{path}` or `{path|format}` with the formats `number`, `integer`, `minor`, `date`, `time`,
    `datetime`;
  - a day in arguments and filters is `{"$date": "today" | "weekStart" | "monthStart", "days": n}` in the owner's time
    zone, the week starting on Monday.
  There are no expressions, and nothing is evaluated.
- A widget may call the read tools of modules and, of the core, `search`, `calendar_list`, `calendar_find_free` and
  `jobs_list`. Web tools are left out, since a screen left open would keep calling other sites; so are MCP servers,
  `show_view` and everything that is not `read`. The kind is checked when a widget is saved, by the tool or by
  `PUT /home/layout`, and again at every run. A call gets the user of the request in its context.
- Limits: arguments 1000 characters per call, definition 4000, answer of a tool 200 000, list counted over 500 items,
  20 rows, 31 chart points, drawn schema 16 000 characters, 8 seconds per call, 20 assembled widgets. A list too long
  is an error and is never cut, since a partial count is a wrong number.
- The data is computed by the api when asked: when the screen opens, on the widget's schedule (5 minutes to a day, 15
  by default) while it is open, and after a module it reads reports a change. Between two computations of one widget
  at least 15 seconds pass. The result lives in the memory of the process; a widget nobody looks at is not computed.
- A failure of the data is a state of the widget, not of the request: `GET /home/widgets/{id}/data` answers with a code
  of the error catalog beside the last drawing that worked. A token needs the rights a chat needs to call it.
- The agent has `home_widget_list` (`read`), `home_build_widget` and `home_change_widget` (`write`, reversible). Both
  writes compute the widget before saving it and return it as a view, so the card in the chat is the preview and has
  "Undo". Being reversible they run without a card at every confirmation level (ADR-0047); removing is left to the
  owner on the screen.
- A call that shows a view keeps the other fields of its result beside the text of the view, because "Undo" is read
  from the stored result. That text is cut to 3000 characters so that the whole stays within the limit of a result.

## Consequences

The agent has to see the answer of a tool before it can write paths into it; a wrong path comes back with the keys that
do exist. A module that changes the shape of an answer breaks the widgets that read it, and the widget says which path.
"Read" is the module's own declaration: a read tool that calls a model through `ctx.ai` (ADR-0044) would spend on every
refresh, bounded by the limits of that module. A call that runs out of time is abandoned, not cancelled. The memory
cache is per process, which one api serves; a second one would only compute more often. Anything the language cannot
say, such as joins of two answers or arithmetic between numbers, is left to step three (HTML widgets) or to a view of a
module.
