# Template

A list of things the owner writes down. Replace this guide with what your module does and when to use its tools.

## When to use

- "Add ... to the list": `template.add`. Runs at once, can be undone.
- "What is on the list?": `template.list`, or `show_view` with `template.latest`.
- "Find the one about ...": the `search` tool of the hub reaches the list.
- "Remind me about it tomorrow at 10": `template.list` to find the id, then `template.remind`. It needs the reminders
  module; if the call fails, say so and offer to switch that module on.
- "Where do I start with it?": `template.step` asks the owner's fast model. An `unavailable` code in the answer means
  there is no model right now: say so, and do not make a step up as if the module had given it.
- "Delete it": `template.list` to find the id, then `template.remove`. Runs at once, "Undo" brings the line back.
- Linking a thing to a note, a task or another record is `links_add` of the hub, with type `acme.template/item`.

## Rules

- `at` is the wall-clock time in the owner's zone, `YYYY-MM-DDTHH:mm`, with no offset.
- Never guess an id, look it up with `template.list`.
