# ADR-0007: Deploy as Docker images with one compose stack

Status: accepted (2026-12-02), revised 2026-12-04; storage amended by [ADR-0053](0053-artifacts-live-in-s3.md)

## Context

The self-hosted hub needs reliable reminders and HTTPS for the Mini App and webhook. Images and one Compose file
must support plain Docker, Dokploy, Caddy or Traefik on a VPS or home server.

## Decision

- One multi-stage `docker/Dockerfile` on `oven/bun` (the version of `packageManager`), built from the repository root,
  with targets `api`, `worker` and `web`. All three share one `bun install --frozen-lockfile` of the whole monorepo,
  so the lockfile installs exactly as in development and CI.
- `api` and `worker` run TypeScript directly from `apps/<app>` (bun takes the decorator settings from the tsconfig of
  the working directory). They keep the full dependency tree minus the build and lint tools, because they pack the
  built-in modules from `modules/` on start (`upgradeBuiltins`), which needs the libraries the module bundles import.
  External packages build in their own repository; the core image includes only the external template.
- `module-host` has no image of its own: the worker starts each isolated module as a child process from
  `apps/module-host` inside the worker image. The api reaches the hosts through Unix sockets in `MODULES_DATA_DIR`, so
  api and worker mount the same volume. Artifacts are not on it: they live in S3 (ADR-0053).
- `web` is the Next standalone output, run by bun. The `/api` rewrite is resolved at build time, so the images are
  built with `API_ORIGIN=http://api:4000` and the api service must be named `api`.
- Every image runs as the non-root `bun` user under `tini`, answers a Docker `HEALTHCHECK` (`/healthz` of api, worker
  and web) and stops on `SIGTERM` through Nest shutdown hooks.
- `docker/compose.yml` (project `mosaic`) runs PostgreSQL 18 with pgvector and pg_trgm, Redis 8 with AOF, SearXNG
  without a published port, a one-shot `migrate` service (`prisma migrate deploy` from the api image), then api and
  worker once it has finished, then web once the api is healthy. Module schemas are migrated by the hub itself when a
  module is installed. Secrets come from `docker/.env` (`bun run setup --docker` fills them); only web is published,
  on `127.0.0.1` by default, and api on `127.0.0.1` for a proxy that routes `/api` to it directly.
- GitHub Actions push `ghcr.io/seeroy/mosaicone-{api,worker,web}` for `linux/amd64` and `linux/arm64`, each platform on
  a native runner, merged into one manifest: `edge` and `sha-<short>` on every push to `main`, `<version>`,
  `<major>.<minor>` and `latest` on a release. release-please tags `v<version>` and calls the image workflow itself,
  because a tag made with `GITHUB_TOKEN` does not start other workflows.
- TLS and routing are outside the stack: Caddy or nginx on the host, or Traefik of Dokploy, which runs the same
  compose file. Without HTTPS the bot works in `polling` mode.
- One replica of each process; the scheduler and agent runs rely on database locks, not on a single process.

## Consequences

- One command brings the hub up on any Docker host: `docker compose up -d` in `docker/` after filling `docker/.env`.
- The api and worker images are large (the dependency tree of the monorepo), the price of packing modules on start
  without a separate build of each module into the image.
- Backups are the `postgres`, `s3` and `data` volumes; an encrypted off-site `pg_dump` schedule is left to the owner.
- Local development keeps `docker/compose.dev.yml` with the project name `mosaic-dev`, infrastructure only.
