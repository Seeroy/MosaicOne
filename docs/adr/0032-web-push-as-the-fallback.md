# ADR-0032: Web Push is the fallback of critical notifications

Status: accepted, 2026-12-03.

## Context

Critical notifications need a fallback when Telegram delivery fails. The owner may be signed in to several
browsers.

## Decision

- Only a notification marked `critical` is pushed, and only when Telegram cannot bring it: the bot is off, the owner
  blocked it, or the last of the delivery attempts failed. A push service accepting it marks it delivered.
- A browser subscribes on Settings → Notifications. The subscription belongs to its session: signing the browser out,
  from anywhere, ends its pushes. A subscription the push service reports as gone (404, 410) is deleted.
- The VAPID pair is made on first use and kept in `app_setting`; the private key, the address of a subscription and its
  keys are sealed with the instance key. The routes are for sessions only, never for API tokens.
- The messages are encrypted and signed by the `web-push` library; the request itself goes through the guarded fetch,
  because the address comes from a browser.

## Consequences

- With neither a bot nor a subscribed browser a critical notification stays in the app, and no attempt is spent.
- Notifications with buttons are delivered by the api (ADR-0031) and are never critical today; one that became critical
  would be pushed only while the bot is off.
- iOS delivers Web Push only to a hub added to the home screen, which needs a manifest the web app does not have yet.

## Alternatives considered

- **Push every notification to the browsers.** Two buzzes for everything, which the owner would switch off.
- **Send through `https.request` of the library.** It would bypass the check of private addresses.
