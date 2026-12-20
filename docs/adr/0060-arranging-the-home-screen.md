# ADR-0060: The agent arranges the main screen, and calls of widgets are bounded

Date: 2026-12-04. Status: accepted.

## Context

The agent can add but not rearrange home widgets. Assembled widgets cannot calculate across answers, timeouts
leave calls running, and AI-backed read tools can incur costs on every refresh.

## Decision

- **Arranging.** `home_arrange_widget` moves, resizes or puts back one widget and `home_remove_widget` takes it off a
  screen, both `write` and reversible: the widget stays in the catalog. `home_delete_widget` deletes a widget of the
  owner's own for good and is `destructive`, so it follows the confirmation policy like any deletion. It replaces
  `home_remove_page`.
- **Editing by the owner.** `PUT /home/widgets/{id}` renames an own widget, changes the refresh interval of an assembled
  one and the parameters of a pinned view. The view is drawn with the new parameters first, and ones it cannot be drawn
  with are not saved. Only parameters that are plain fields of the view's schema are offered.
- **Pinning from Telegram.** A message of a view a chat showed carries a button that keeps it on the main screen and
  then offers to take that pin back. Callback data holds the call or the widget, never the owner.
- **The consent card of a page** shows one version until the owner decides or asks for the newer one, and sends what it
  showed; the api already refuses a version that is no longer current.
- **Arithmetic is declared.** A number of a `number` or `progress` block may be `{op, of}` with one of `add`,
  `subtract`, `multiply`, `divide` and `percent` over two to four numbers: constants, values taken from answers and one
  nested operation of the same shape. A division by zero has no value and is shown as a dash.
- **A join is declared.** A list, a chart and an aggregated value may carry `join: {from, on, equals, as}`: every item of
  the list gets under `as` the first item of the other list with the same key, or null. The 500 item limit holds for both
  lists, and a key that no item has is an error of the path. There are still no expressions and nothing is evaluated.
- **A call made to redraw a widget** (an assembled widget, an HTML widget and a pinned view) runs in a widget run, which
  crosses the socket of an isolated module in both directions. In it `ctx.ai` refuses with
  `AI_REFUSED_IN_WIDGET`: a widget redraws without a model, so a tool that needs one cannot be its
  source. The run carries a signal that fires when the screen stops waiting; it is the `ctx.signal` of the tool and it
  drops the request to a module host.

## Consequences

Cancellation is cooperative. A tool that ignores its signal, a query already sent to the database and a loop that never
yields run to their end, and only their result is dropped. The refusal of models is a guard against spending by accident
and not a wall against a module that wants to spend: a module in the core can do what the core can, and the limits of
ADR-0044 still bound it. "Read" stays the module's own declaration for everything but models.

## Alternatives

- Counting the model calls of widgets against a separate allowance: another limit to explain, for something a widget
  should not do at all.
- Expressions in texts or values: a parser and an evaluator for text the agent writes from foreign content.
- Forgetting a widget as a reversible write: the definition would be gone after the ten minutes of "Undo".
