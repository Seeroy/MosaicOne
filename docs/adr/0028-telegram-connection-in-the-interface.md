# ADR-0028: The Telegram connection and the Mini App are set in the interface

Status: accepted (2026-12-03)

## Context

Bot configuration through environment variables requires a restart and prevents owners from managing the
connection in the UI.

## Decision

- The token and the update mode set in Settings → Telegram are stored in `app_setting`; the token is sealed with the
  instance key. What the owner set wins, `TELEGRAM_BOT_TOKEN` and `TELEGRAM_MODE` are the fallback.
- A token is stored only after Telegram recognised it. `api` rebuilds the bot in place, `worker` reads the connection
  on every pass, so no restart is needed.
- Changing the token, the mode or the Mini App address needs a second-factor code. All routes of the screen are for
  the owner's browser session only.
- The Mini App can be switched off: no `web_app` buttons, sign-in by `initData` is refused on the server and the
  sessions it opened are ended. Its own address must be https without credentials, query or fragment, and its origin
  is accepted for cookie writes.
- Senders who are not the owner are counted without the words of their messages; the table keeps the last hundred.

## Consequences

- A database dump together with the instance key gives away the bot token, as with the other stored keys.
- Losing the instance key makes the stored token unreadable; the screen says so and the environment can be used.
