# ADR-0065: In-memory offline data

Status: accepted (2026-12-04)

## Context

Offline web and Mini App screens should retain their last received data with its age. Data is private, including
on shared or lost browsers. Offline reload needs a service worker for Next pages.

## Decision

- **Nothing of the answers is written to the device.** The copy is the TanStack Query cache in memory, kept for an hour
  after a screen is left. A copy on disk would only help together with an offline app shell, and would add a store of
  private data that needs an allowlist, versioning and removal.
- **The hub decides whether there is a connection.** A failure that is not a problem of the api makes the web ask
  `getSystemInfo`; no answer, or a status of 500 and above, means the hub is gone. The browser's `offline` event is
  trusted at once, its `online` event only starts a new question. While the hub is gone the web asks every 3 seconds.
- **Reads wait, writes fail.** TanStack Query is told it is offline, so reads pause with the data they have instead of
  turning into errors. Mutations run with `networkMode: "always"`: nothing the owner did is queued and sent later.
- **One note for the whole screen**, in the web frame, the Mini App and the "Ask" panel, dated by the oldest data a
  query on screen holds (settings the frame reads once do not count). After the hub answers, the note stays until the
  queries on screen have been asked for anew.
- **Navigation**: Next `experimental.useOffline` holds a navigation until the network returns, and
  `staleTimes.dynamic` of 30 minutes lets a screen opened recently open again without the server.
- **Leaving.** Signing out removes the unsent chat texts from `localStorage` and loads the sign-in page anew, which
  drops everything in memory. The same happens when data already received is refused with `UNAUTHENTICATED`, that is
  when the session was ended elsewhere.

## Not covered

A reload, a cold start or a closed tab without a network shows the browser's error page. A reload while the web server
is up and the api is down ends at the sign-in page. A screen never opened has nothing to show, and one left more than
an hour ago has lost its data. A session ended elsewhere keeps its data on screen until that browser reaches the hub.

## Consequences

Secrets and session-only screens need no special rule, since nothing is stored. Screens need no code of their own: they
read through TanStack Query as before. Offline reading across reloads, if wanted, needs a service worker and an encrypted
or allowlisted copy, and a new decision.
