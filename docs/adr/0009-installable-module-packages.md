# ADR-0009: Installable module packages with trust tiers

Status: accepted (2026-12-02). Amends ADR-0001: modules are no longer Nest modules compiled into the core.

## Context

Modules must install into a running instance as ZIP packages with a manifest, `activate(ctx)`, a frontend bundle
and contributions. The original workspace-only build cannot do this. In-process extensions can bypass permission
checks through `fs` or `fetch`.

## Decision

- A module is a `.mosaicmod` zip: `mosaic-module.json`, `backend/index.js`, `frontend/index.js`, `migrations/*.sql`,
  locales, `SKILL.md`, `faq.json`, assets, optional Ed25519 signature. The contract lives in `docs/module-sdk.md`.
- Built-in modules are developed in `modules/*`, packed by `bun run pack`, shipped inside the `worker` image and
  installed through the same pipeline on first start.
- Any package may be installed. A signature is verified and shown when present but is not required. Install requires administrator review of permissions and trust tier (ADR-0083).
- Trust tiers:
  - **built-in** and **trusted** (explicitly promoted by the owner): the backend is activated inside `api` and
    `worker`;
  - **isolated** (default for everything else): one `module-host` process per module, started by `worker` with an
    empty environment plus explicit variables, Postgres credentials of the module's own role, and every `ctx` call
    implemented as RPC to the core where permissions are enforced.
- `ctx` is the same interface in both tiers, so a module does not know where it runs.
- Module HTTP routes are served by a dispatcher in `api` at `/api/m/:slug/*`, executed as the owner, non-GET calls
  audited. Isolated modules receive the request over RPC.
- Lifecycle: validate manifest, engine, dependencies, signature and sha256; stage; run migrations; atomic swap;
  activate. Activation errors are stored in `module_package.last_error`. Packages are retained locally and unpacked into the runtime volume.

## Consequences

- Trusted modules can technically do more than they declare; promoting a module is a deliberate owner decision.
- Each isolated module uses a separate Bun process (about 60 MB idle in the original measurement).

## Alternatives considered

- **Compiled-in modules, packages later.** Faster start, rejected by the owner.
- **Everything in-process.** Simplest, but permissions would be advisory only.

## Runtime details

- RPC is JSON over HTTP on a per-module unix socket (`<dataDir>/<slug>.sock`). The worker spawns and supervises the
  host; the api only attaches to the socket, so both processes reach the same host. An update replaces the host, so
  the api attaches when the worker publishes `ready`, and only the worker records its status. The host gets an empty
  environment plus six `MODULE_*` variables; a test reads the host's `process.env` through a tool.
- The module role is a real login role with its own derived password (HMAC of `SECRETS_ENCRYPTION_KEY`), in-process
  modules use it too instead of `SET ROLE` on a shared pool. One mechanism for both tiers, isolation enforced by
  Postgres either way; the role cannot read `public`.
- Migrations run as the module role inside one transaction each and are recorded with sha256 in
  `mod_<slug>._migrations`; changing an applied migration fails the install.
- The package directory is named after the archive hash, so an update is one database row change and a failed install
  never touches the running build.
- Install, update and removal are announced on the Redis channel `mosaic:modules`; api and worker (de)activate
  without a restart.
- Frontend bundles import `react`, `react-dom` and `@mosaic/ui/*` from `window.Mosaic.modules`. `module-pack` rewrites
  those imports at build time (named exports are read from the real module), so a bundle carries no React.

