# ADR-0055: HTML artifacts run as widgets of the main screen, with read-only data the owner allows

Date: 2026-12-04. Status: accepted.

## Context

Users want HTML artifacts as persistent home widgets with hub data and state. The ADR-0016 sandbox uses
`sandbox="allow-scripts"` without network, so `localStorage` fails. Generated pages may contain code from
untrusted web pages, forwards or imports and must be treated as hostile.

## Decision

- **A widget is data.** `home_setting` keeps `{ id, artifactId, title, sources }`, one widget per artifact, at most 12.
  The widget runs the latest version of the artifact. The agent places it with `home_add_page` (`reversible`) and
  deletes it with `home_delete_widget` (ADR-0060), the owner with "Pin to the home screen" on an HTML artifact.
- **The sandbox does not change**: `allow-scripts` only, `srcdoc`, the policy first in the document. `webrtc 'block'`
  and `x-dns-prefetch-control: off` are added. All pages of the web app now answer with `Content-Security-Policy:
  frame-src 'none'` and `X-DNS-Prefetch-Control: off`: the first stops the frame from navigating itself to an address,
  which its own policy cannot do, and `about:srcdoc` is not subject to it.
- **The bridge.** A script of the hub runs in the document before anything of the page, opens a `MessageChannel`, hands
  one port to the parent and defines the frozen `window.mosaic`. The parent accepts one connect, only from the window of
  that very frame, with an opaque origin and the nonce of the document it has just set. Another page, version, consent or
  restart makes a new frame element. Messages are strings of at most 20,000 characters and 32 levels, checked by a strict
  Zod union of five operations: `data(name)` and `storage.get | set | remove | keys`. A page never names a tool, an
  argument, an artifact or a user. Replies carry the data or one word of a short list, never a text of the hub. The
  screen limits requests, writes and requests in flight, and asks for data at most every 15 seconds.
- **Data.** A widget declares up to four calls of the same read tools as an assembled widget (ADR-0049), with fixed
  arguments. The api makes them as the owner of the session, checks the kind at every call, drops keys that name an
  account id or a credential, redacts secrets in strings and refuses more than 256,000 characters.
- **Consent** is a record of its own (`page_grant`): the artifact, the exact version the owner looked at and the sha256
  of the declared calls. It is checked at every reading. A new version, restoring an old one included, or another list
  ends it; removing the widget or taking the permission back deletes it, and "Undo" does not bring it back. Only a
  browser session of the owner writes it: no tool does, no API token reaches it, and so no confirmation level of
  ADR-0047, "Auto+" included, can grant it. The card lists every call with its arguments and says plainly that a
  malicious page may still carry out what it read. It keeps showing the version it opened with: a newer one that arrives
  meanwhile disables "Allow" until the owner asks to see it.
- **Storage** (`page_state`) belongs to one artifact: 64 keys, 64 KB, 16 KB per value, in a widget and in the artifact
  panel alike. The panel gives storage and never data. A page that sees data reads and writes a scope of its own, named by
  the digest of the calls, and only with the version that holds the consent: otherwise a later, unapproved version could
  read what an approved one saved and then try to carry it out. On approval the scope starts as a copy of what the page
  kept without data; scopes of other lists are deleted. It is in the export (`pages.json`), goes with the deletion of all
  data and with the artifact, and deleting the data of a module deletes every scope that saw data. The journal records
  allowing, taking back, clearing and the first write of a page in a day, not every save.
- **Elsewhere.** A chat, Telegram and MCP run no HTML (ADR-0004): the call of `home_add_page` shows a card with a few
  lines and a link to the main screen.

## Threat model

| Attack | What stops it |
|---|---|
| Take the session, cookies or the api | opaque origin, `connect-src` and everything else `'none'` |
| Send data out by a request, an image, a form, a popup, a download | the policy of the document and the sandbox attributes |
| Send data out by navigating the frame, a link or `meta refresh` | `frame-src 'none'` of the app; no popups and no top navigation |
| Pretend to be another frame, reuse the bridge after navigating | source, origin and nonce check, one connect, a private port |
| Read other data than declared, or write | the page sends a name only; read tools only, checked at every call |
| Keep access after being rewritten, by the agent or anyone | consent bound to the version id and the digest of the calls |
| Pass what it read to a later version | storage of a page with data is apart and needs the consent |
| Flood the api, the journal or the database | limits in the screen and the api, quotas, one journal line a day |
| Draw its own "allow" button | the card is outside the frame, only it calls the api, with the session |

What is not stopped, and is why allowing data is the owner's call:

- WebRTC: `webrtc 'block'` is honoured by few browsers. A page can open a peer connection and put data into the address
  of a server it names. Removing the constructors in the document would not help, a page makes a nested frame with
  fresh ones.
- Hints that resolve a name or open a connection ahead of time (`preconnect`, DNS prefetching) are not covered by any
  policy directive in every browser.
- Any fault of a browser in its sandbox or policy.
- A page that loops or eats memory can freeze the tab where the browser runs frames in the process of the app. No
  attribute, policy or header of a page lets the app demand a process or a CPU limit for a `srcdoc` frame, so nothing
  is done about it here. The owner removes the widget from another device or asks the agent to.
- A page with access can show the owner anything, including text that asks them to type or copy something. What the owner
  types into a page is kept by it and readable by its later versions.
- Pages on one screen can post messages to each other's windows. The hub does not listen to them, a page that does
  trusts what it hears at its own risk.
- "Read" is the declaration of the tool. A widget cannot spend on a model through it (ADR-0060), but a module whose read
  tool calls a paid service of its own or writes does so for a widget too.

## Alternatives

- A separate origin for artifacts: another domain and certificate for a self-hosted hub, and it still would not close
  WebRTC.
- A page naming tools itself, with the owner allowing a set: more to get wrong at the bridge, and nothing a page needs
  that fixed named calls do not give.
- Consent for the artifact, kept across versions: an edit written from foreign content would inherit the data.
- `allow-same-origin` with `localStorage` of the browser: gives the page the origin of the app.

## Consequences

After every edit of a page with data the owner allows it again. Its records saved with access come back then; the panel
and the widget without access show only what was kept without it. Embedding any address in a frame of the web app is
no longer possible.
