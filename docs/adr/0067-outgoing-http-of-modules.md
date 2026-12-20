# ADR-0067: Core-mediated module HTTP requests

Status: accepted (2026-12-05)

## Context

`ctx.http.fetch` is specified but unimplemented. Modules need outgoing HTTP governed by `permissions.network`,
including downloads from CDNs with unpredictable hostnames.

## Decision

- **The core makes every request**, for built-in, trusted and isolated modules alike: `ctx.http.fetch` is a call of the
  core gateway, so the manifest is checked in one place and a host gets no more than a module in the core.
- **Only listed hosts over https.** An entry of `permissions.network` is an exact host, optionally with a port, or
  `*.example.com` for any subdomain on the boundary of the domain. The wildcard does not include the domain itself,
  and a wildcard over a single label opens nothing. A login in the address is refused.
- **No private addresses.** The request leaves through `guardedFetch` of the core with private addresses closed. The
  development switch that opens them to AI endpoints does not apply to modules.
- **Redirects are followed by hand**, at most three, and each hop is checked again. A hop to another origin drops the
  headers the module wrote, a redirect that would carry a body there fails.
- **Bounds:** a request body of 1 MB, 20 s for the whole exchange (30 s at most), an answer of 5 MB unless the module
  asks for more (15 MB at most). Cookies are neither sent nor returned.
- **Errors name the host only**, since an address may carry a key. A refusal by the manifest is `PermissionDenied`.
- The request has no owner, so it writes no audit line of its own: the route, tool or automation that made it is what
  the audit log records.

## Consequences

- Bodies cross the unix socket of an isolated host as base64.
- Both RPC sockets no longer close a call after ten silent seconds, which Bun does by default.
- `guardedFetch` resolves an https host before `fetch` resolves it again; a host that changes its answer in between is
  stopped only by TLS, as for the other outgoing requests of the hub.
- An isolated process can still open a connection of its own: there is no OS sandbox.
