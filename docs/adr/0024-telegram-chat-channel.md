# ADR-0024: The Telegram bot as a chat channel of the agent

Status: accepted (2026-12-03)

## Context

The bot needs text, streamed replies, confirmation and question buttons, and reminder snoozing. grammY lacks the
required `sendRichMessageDraft` and HTML widget methods, which have yet to be verified on a live bot.

## Decision

- The bot lives in `api` and talks to the agent through the `ChatPort` of `@mosaic/telegram`; `apps/api` implements it
  with the same `ConversationsService` and `ToolCallsService` as the web app. Every call carries the Telegram id of
  the verified sender, which becomes the owner inside `runAsUser`. Callback data holds only entity ids and short
  codes, never a user id, and never the text of an answer (a question is answered by the position of its option).
- A message goes to the main conversation as channel `telegram`, or to the chat that `/new` started (kept in Redis
  until `/main`). One run per conversation: a second message while one runs is answered with "still answering".
- The answer streams by editing one message (about one edit a second, 429 waited out, a long answer split into several
  messages at the end, a failed HTML parse resent as plain text). The relay runs in the background: the webhook is
  answered at once, and `update_id` is claimed in Redis so a redelivered update runs once. `sendRichMessageDraft` stays
  the later upgrade of the same transport.
- Cards are the `tg-rich` rendering of `@mosaic/renderer`. `write` and `plan` cards have confirm and decline buttons,
  `reversible` writes come back with "Undo", questions with option buttons. A `destructive` card has only a link to the
  web app and a decline button, and the port refuses to approve it even if a forged callback arrives: dangerous actions
  are never run from Telegram.
- "Snooze" (15 minutes, an hour, tomorrow at 09:00 owner time) delivers the same notification again through a one-off
  row of the scheduler (`source=core`, key `snooze:<notification id>`), so it survives restarts and obeys quiet hours.
  Critical notifications carry no snooze buttons.
- A sign-in from a browser (user agent) that no earlier session of the owner had creates a critical notification, so it
  reaches Telegram through quiet hours. The very first sign-in is not "new".

## Update: views, widgets and drafts

grammY 1.48 ships `sendWidget`, `editMessageWidgetData`, `answerWidgetQuery`, `sendRichMessageDraft` and the
`widget_query` and `stopped_message_generation` updates, so no hand-written calls are needed.

- A view an answer showed follows it as its own message. With the owner's widget switch on and a view that declares a
  `widget`, it is an HTML widget; otherwise, and whenever `sendWidget` fails, it is markdown with an inline keyboard.
- Every sender asks `telegramWidgetsEnabled` first, including edits and drafts. The switch is off by default.
- A button carries only a random token (`wa:<token>`, the same token inside a widget). The action lies in Redis for
  7 days together with the owner and the call that holds the view; a foreign or unknown token does nothing. The press
  runs the same view action as the web app, so destructive writes still end as a card that only the web app approves.
- `widget_instance` remembers widget messages, so a press, a decision or an "Undo" made in Telegram redraws them.
- With widgets on, the answer streams as a message draft (about 0.7 s between pushes, a 15 s heartbeat while tools
  run) and ends as a normal message; when Telegram refuses the draft, the edit stream is used.
- None of this is verified against a live bot yet.

## Update: the Mini App

The `/start` button opens `/tma`. The other screens are the web routes themselves: after signing in, the Mini App sets a
`mosaic_miniapp` session cookie and the web layout draws the Mini App frame (tab bar, native back button) around them;
an ordinary browser tab with that cookie gets the web frame. Buttons of the bot that lead to a screen open
`/tma?next=<path>`, and only paths inside the app are followed.

## Consequences

- Questions with several choices (`multiple`) are ticked right in the card: the choice so far is a bit mask inside the
  callback data, so the bot keeps no state.
- Photos and documents are attached to the message; the files of an album arrive as separate updates and are held for
  about a second in memory, six at most (a restart in that second loses them). Voice messages, video notes and audio
  files are transcribed with the `voice` role; the caption of an audio file goes in front of the transcript.
- The last answer carries "Regenerate" while its run changed nothing.
- The bot speaks the language of the owner's profile; the command menu follows the language of the Telegram client.
- Snoozing a repeating notification adds one extra delivery, the repeat itself is untouched.
