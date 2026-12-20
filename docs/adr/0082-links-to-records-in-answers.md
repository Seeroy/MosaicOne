# ADR-0082: Links to records in assistant answers

Date: 2026-12-07. Status: accepted. Extends [ADR-0004](0004-ui-schema-with-render-targets.md) and
[ADR-0066](0066-telegram-rich-messages-and-call-titles.md).

## Context

Search results expose `path` and views expose `to`, but models print these as plain text, unusable in Telegram.
Model-generated Markdown links need validation at render time because prompts can include untrusted text.

## Decisions

- The prompt tells the model to point at a record with a markdown link of its name to the path a tool gave,
  `[Buy milk](/m/tasks/<id>)`, and never to print a bare path or id. The description of `search` says the same.
  Module tools that return a record give its `path` next to its name (module-sdk §3.3); no new field or type.
- One check, `appLinkPath` in `@mosaic/renderer`, decides what is a path of the app: one leading slash, no `//`, no
  backslash, whitespace, quotes or colon, no `..` and no encoded slash, backslash, dot, percent or control character
  in the path part, at most 300 characters. The query may carry encoded values (`/memory?file=notes%2Fwork.md`).
- Web and Mini App: the markdown renderer of `@mosaic/ui` opens such a link in place through a navigation context the
  chat provides (`router.push`), a plain same-tab anchor elsewhere. Every other link keeps today's behaviour: new tab,
  `noopener noreferrer nofollow`; `javascript:` and other schemes are dropped by `react-markdown` as before.
- Telegram: a path of the app means nothing in a message, so the text keeps only the name of the link, in the rich,
  HTML and plain renderings, while streaming and at the end. Under the last message of the answer each linked record
  gets a button with its name (up to six), built by the same `screenButton` as notifications: `web_app` into the Mini
  App with `?next=<path>`, else the https address of the web, else none. Links that are not app paths are left exactly
  as before; previews stay disabled.

## Consequences

- No in-text `t.me/<bot>?startapp=` links: the payload is limited to 64 characters of `[A-Za-z0-9_-]` and would need
  its own encoding of paths; the button is the mechanism the bot already uses for screens.
- Texts that reach Telegram outside a chat answer (results of jobs, notifications written by the model) lose the
  address and keep the name, without a button.
- A link only opens a screen of the hub in the session already there; pressing it never runs a tool or a write.
