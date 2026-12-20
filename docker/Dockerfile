# syntax=docker/dockerfile:1.7

# Images of the hub, built from the repository root:
#   docker build -f docker/Dockerfile --target api .     -> api (also runs the one-shot core migrations)
#   docker build -f docker/Dockerfile --target worker .  -> worker, starts the module hosts as its own child processes
#   docker build -f docker/Dockerfile --target web .     -> web (Next standalone)

# The same bun as packageManager in package.json and CI, so the lockfile installs the same way everywhere
ARG BUN_VERSION=1.4.5
# for the PyPI MCP servers and the .py scripts of skills, in the images of api and worker only (ADR-0062)
ARG UV_VERSION=0.13.13
# the series of the Debian release under the bun image; the pin allows its security updates and nothing else
ARG PYTHON_VERSION=3.13

FROM ghcr.io/astral-sh/uv:${UV_VERSION} AS uv

# slim (glibc), not alpine: the Prisma schema engine and the SWC binaries are built for glibc
FROM oven/bun:${BUN_VERSION}-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    CHECKPOINT_DISABLE=1 \
    PRISMA_HIDE_UPDATE_MESSAGE=1

# Only the package.json files of the workspaces, so the install layer below survives any source change
FROM base AS manifests
COPY . /src
RUN cd /src && find . -name package.json -not -path "*/node_modules/*" -exec cp --parents {} /app/ \;

# One install for all images: the frozen lockfile of the monorepo, hoisted as bunfig.toml says
FROM base AS deps
COPY bun.lock bunfig.toml ./
COPY --from=manifests /app/ ./
# the root `prepare` installs git hooks; there is no git in the image
RUN bun -e 'const p = await Bun.file("package.json").json(); delete p.scripts.prepare; await Bun.write("package.json", JSON.stringify(p))'
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

FROM deps AS source
COPY . .
RUN bun run db:generate

# ── web ──────────────────────────────────────────────────────────────────────────────

FROM source AS web-build
# rewrites of /api are resolved at build time, so the address of the api is baked into the image
ARG API_ORIGIN=http://api:4000
ARG VERSION=dev
ENV API_ORIGIN=${API_ORIGIN} \
    NEXT_PUBLIC_VERSION=${VERSION} \
    NODE_ENV=production
RUN --mount=type=cache,target=/app/apps/web/.next/cache \
    bun run --cwd apps/web build

FROM base AS web
RUN apt-get update \
 && apt-get install -y --no-install-recommends tini \
 && rm -rf /var/lib/apt/lists/*
ARG API_ORIGIN=http://api:4000
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    API_ORIGIN=${API_ORIGIN}
# standalone traces from the repository root, so the server sits in apps/web; static and public are not traced
COPY --from=web-build --chown=bun:bun /app/apps/web/.next/standalone ./
COPY --from=web-build --chown=bun:bun /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=web-build --chown=bun:bun /app/apps/web/public ./apps/web/public
USER bun
EXPOSE 3000
STOPSIGNAL SIGTERM
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT ?? '3000') + '/healthz').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["bun", "apps/web/server.js"]

# ── api and worker ───────────────────────────────────────────────────────────────────

# The server runs TypeScript as is, but packs the built-in modules on start, so the libraries their bundles import
# and the Tailwind compiler of their styles stay; only the tools that build the web app or check the code go
FROM deps AS server-deps
RUN rm -rf node_modules/next node_modules/@next node_modules/turbo node_modules/@turbo \
    node_modules/oxlint node_modules/@oxlint node_modules/oxfmt node_modules/@oxfmt \
    node_modules/lefthook node_modules/lefthook-* node_modules/knip node_modules/dependency-cruiser \
    node_modules/@commitlint \
    node_modules/@tailwindcss/postcss node_modules/@tailwindcss/oxide-wasm32-wasi node_modules/@swc

FROM base AS server
# tini forwards SIGTERM and reaps the module hosts; openssl is needed by the Prisma schema engine
ARG PYTHON_VERSION
RUN apt-get update \
 && apt-get install -y --no-install-recommends tini ca-certificates openssl "python3=${PYTHON_VERSION}.*" \
 && rm -rf /var/lib/apt/lists/*
# both api and worker start extensions: a confirmed card runs in the api, checks and agent runs in the worker
COPY --from=uv /uv /uvx /usr/local/bin/
ENV NODE_ENV=production \
    MOSAIC_INSTALL=docker \
    MODULES_DATA_DIR=/data/modules
COPY --from=server-deps /app/node_modules ./node_modules
COPY --from=source /app/package.json /app/bun.lock /app/bunfig.toml /app/tsconfig.json ./
COPY --from=source /app/packages ./packages
COPY --from=source /app/modules ./modules
# the template the agent writes new modules from (ADR-0046)
COPY --from=source /app/templates/module ./templates/module
COPY --from=source /app/apps/api ./apps/api
COPY --from=source /app/apps/worker ./apps/worker
COPY --from=source /app/apps/module-host ./apps/module-host
# the only writable place: unpacked module packages and host sockets, shared by api and worker; artifacts are in S3
RUN mkdir -p /data/modules && chown -R bun:bun /data
USER bun
STOPSIGNAL SIGTERM
ENTRYPOINT ["/usr/bin/tini", "--"]

# bun takes decorator settings from the tsconfig of the working directory, Nest needs the one of the app
FROM server AS worker
WORKDIR /app/apps/worker
ENV WORKER_HEALTH_PORT=4001
EXPOSE 4001
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:' + (process.env.WORKER_HEALTH_PORT ?? '4001') + '/healthz').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["bun", "src/main.ts"]

# Last, so a plain `docker build` without --target gives the api
FROM server AS api
WORKDIR /app/apps/api
ENV API_PORT=4000
EXPOSE 4000
# start-period covers packing the built-in modules on the first start
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:' + (process.env.API_PORT ?? '4000') + '/healthz').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["bun", "src/main.ts"]
