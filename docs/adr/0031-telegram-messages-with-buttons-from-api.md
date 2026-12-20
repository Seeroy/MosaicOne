# ADR-0031: Telegram messages that carry buttons are sent by the api

Status: accepted, 2026-12-03. Extends ADR-0023 (delivery) and ADR-0027 (drafts of modules).

## Context

Worker notifications need live buttons for module drafts and job results. The API builds cards, stores view
tokens and receives callback updates, so it must send these messages.

## Decision

- A notification whose `ref.type` is `draft` or `job-result` is **interactive**. The worker's delivery leaves them
  alone; the api delivers them every few seconds with the same claim over the `notification` table, so quiet hours,
  the attempt limit and at-least-once delivery are the same. Without a running bot nothing is claimed.
- The message is made at delivery time from the current data. A draft decided on the web in the meantime is marked
  delivered without a message.
- A `ref` is written by whoever made the notification, so it counts only for what that maker owns: a draft ref only
  from the module the draft belongs to (`source`, which the core sets), otherwise the notification goes as plain text.
- Callback data of a draft is `md:<y|n>:<draft id>:<revision>`. The revision is a short hash of the payload: a yes for
  content that changed since it was shown redraws the card instead of saving. A deletion is never confirmed from
  Telegram, also when the callback is forged. The decision runs through the same service as the web card, with the
  Telegram channel in the audit log.
- Only the first open draft of a module sends a notification, so after a decision the bot shows the next waiting one.
- The worker reads the bot connection on every pass (token and mode set in the interface, the environment as the
  fallback), so ADR-0028 holds for plain messages too.

## Widgets after writes made elsewhere

A widget in Telegram shows data that can change on the web, through a job or inside a module. The api looks every few
seconds for a new row in the audit log or the outbox of the owner; when there is one, it loads the views of the recent
widget messages again and pushes those whose tree differs from the last push. No new channel between the processes is
needed, because every write already leaves one of the two rows. A snapshot view, such as a digest, is never reloaded.

## Consequences

- A widget is a few seconds behind a write made elsewhere. A module that changes data with neither an audited call nor
  an event is not noticed until the next write.

- Two processes deliver, over disjoint sets of rows.
- While the api is down, interactive notifications wait; plain ones still go from the worker.

## Alternatives considered

- **The worker builds the cards and writes the tokens.** The card logic and the token format would live in two
  processes, and the worker would have to follow the bot of the api when the token changes.
- **A plain message with a "show" button.** One more tap before the owner sees what they are asked to approve.
