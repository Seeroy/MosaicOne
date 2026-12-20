# MosaicOne

A self-hosted personal AI hub on Bun and NestJS. Modules provide data, tools, screens and automations through one interface in Telegram, Mini App and web. Accounts are invitation-only, with administrator and user roles and isolated data (ADR-0074, ADR-0076).

Read [docs/README.md](docs/README.md) for documentation. The [design guide](docs/design/GUIDELINES.md) governs visual decisions; the [module SDK](docs/module-sdk.md) governs module contracts. Record architecture changes in `docs/adr/` and update relevant documentation with behaviour changes. Use neutral sample data (`alex@acme.test`, Acme) in code, tests, seeds and screenshots.

## Stack

- Bun 1.4, Bun workspaces, Turborepo 2, TypeScript 6 strict. One `bun.lock`, `linker = "hoisted"`, relative tsconfig `extends`. Use `@mosaic/<name>` and `@mosaic/mod-<id>`.
- NestJS 12, Zod 4 as schema source, OpenAPI 3.1 through `packages/core/contract`.
- PostgreSQL 18 with pgvector and pg_trgm; Prisma 7 for core, Kysely and SQL migrations for `mod_<slug>` schemas.
- Artifacts use S3 (bundled RustFS or external service); disk only in tests. BullMQ 6/Redis 8 with transactional outbox; SSE from API with Redis pub/sub.
- AI: `openai` SDK, provider adapters and module providers, native Anthropic SDK, MCP SDK. Web: SearXNG, direct sources, Readability → Markdown; provider search fallback.
- Telegram: grammY webhook in API, direct Bot API calls for missing methods.
- Frontend: Next.js 16, React 19, Tailwind 4, shadcn/Base UI, Animate UI, Cult UI, Motion 12, TanStack Query 5, Zustand 5, nuqs 2, next-intl 4 (`ru` default, `en` second).
- API client: hey-api SDK, types, Zod validators and TanStack Query generated in `packages/api-client`.
- Oxlint, Oxfmt, dependency-cruiser, Knip, Lefthook, commitlint, release-please, Renovate. Tests: Bun, shared Docker services and agent evals.
- API and worker images need full frozen-lockfile dependencies (Prisma CLI and module packaging), Python and uv for PyPI and Python skills. Omit build/lint tooling where possible.

## Commands

Run from the root unless a package is specified (`bun run --cwd <path> <script>`).

| Command | Purpose |
|---|---|
| `bun run setup` | Create `.env` from `.env.example`, filling missing secrets; `--docker` targets `docker/.env` |
| `bun run infra:up` / `infra:down` | Start/stop development Postgres, Redis and S3 (`docker/compose.dev.yml`, project `mosaic-dev`) |
| `bun run db:generate` / `db:migrate` / `db:deploy` | Generate Prisma client, create migration, apply migrations |
| `bun run dev` | API (:4000), worker (:4001 probes), web (:3000) |
| `bun run typecheck`, `lint`, `knip`, `format:check` | Checks; lint includes dependency-cruiser |
| `bun run test` | Test packages and scripts, three packages concurrently (`MOSAIC_TEST_PACKAGES`); uses shared Docker containers, `--keep` retains them |
| `bun run test:changed` | Tests for changed packages and dependents |
| `bun run --cwd apps/api test [filter]` | API end-to-end files, up to four workers (`MOSAIC_TEST_WORKERS`); filter selects one file |
| `bun run test:down` | Remove test containers; idle containers expire after `MOSAIC_TEST_IDLE_SECONDS` (default 300) |
| `bun run evals [files]` | Real-model evals in `evals/`, `packages/*/evals`, `modules/*/evals`; `EVAL_BASE_URL`, `EVAL_API_KEY`, `EVAL_MODEL`; optional `EVAL_KIND`, `EVAL_PRICE_INPUT`, `EVAL_PRICE_OUTPUT`, `EVAL_RUB_PER_USD`; report in `dist/evals/report.md` |
| `bun run pack <id>` | Build `.mosaicmod` into `dist/modules/`; `bun run pack template` builds the SDK example |
| `bun run module install <file>` / `remove <slug> [--delete-data]` | Request administrator install approval (24 hours, Telegram or Settings → Modules); remove installed package with live Redis updates |
| `bun run storage check` | Verify S3 write/read/delete |
| `bun run secrets:rotate` | Re-encrypt secrets after changing `SECRETS_ENCRYPTION_KEY` |
| `bun run auth:confirm` | Confirm latest login without bot (development only) |
| `bun run codegen` | Generate OpenAPI and hey-api client; CI checks generated diff |
| `cd docker && docker compose up -d` | Production stack, project `mosaic`, GHCR images `ghcr.io/seeroy/mosaicone-{api,worker,web}` |
| `docker build -f docker/Dockerfile --target api\|worker\|web .` | Build image locally |

Tests use `@mosaic/sdk/testing` and Docker CLI, with at most three shared containers (`mosaic-test-postgres`, `-redis`, `-s3`). Random localhost ports, in-memory storage and no volumes keep them separate from dev/production. Files lease independent Postgres clusters/Redis servers; leases are reclaimed on process death, hub databases cloned from migration-hash templates in `@mosaic/db/testing`. Up to twelve leases across machine runs. The runner removes its containers unless another run uses them.

API and worker must run from their own directories to use the correct decorator tsconfig. Override occupied ports with `API_PORT`, `WEB_PORT`, `API_ORIGIN`. Empty env values count as unset. AI setup uses `/api/ai/providers` and `/api/ai/roles/:role`; keys are encrypted. Non-registry endpoints pass SSRF checks; local development can set `ALLOW_PRIVATE_AI_ENDPOINTS=true`.

Telegram uses `TELEGRAM_BOT_TOKEN` and `TELEGRAM_MODE=polling` locally or `webhook` in production. No token disables the bot; use development login confirmation. Settings overrides env for Telegram. Worker supports `PUBLIC_URL`, `SCHEDULER_TICK_SECONDS`, `AUDIT_RETENTION_DAYS`, `SEARXNG_URL`, `WEB_DOMAIN_INTERVAL_MS`, `MODULE_CATALOG_URL`, `UPDATE_CHECKS`, `MOSAIC_TELEMETRY`, `MOSAIC_TELEMETRY_URL`, `MOSAIC_INSTALL`.

## Repository structure

```text
apps/
  api/            REST, SSE, webhooks, module HTTP routes
  worker/         Agent, outbox, scheduler, automation, install, host supervisor
  module-host/    Isolated module processes and RPC
  web/            Next.js web and Mini App, frontend package runtime
modules/          Built-in notes, tasks, reminders
templates/module/ Public SDK template; packages live in mosaicone-modules
packages/
  core/           User context, errors, outbox, OpenAPI bridge
  sdk/            Module manifest, ctx, entities, tools, views, automations
  module-runtime/ Package lifecycle, schema migration, RPC, permissions
  module-pack/    Package build and signing
  agent/          Agent loop, context, drafts and memory
  ai/             Provider adapters, usage, guarded endpoints
  web/            Search, feeds and page reader (@mosaic/web-layer)
  media/          Attachments, vision, documents and images
  jobs/           Scheduled and background agent tasks
  calendar/       Calendar
  scheduler/      Scheduling and notifications
  artifacts/      Files and memory
  instance/       Setup and export
  extensions/     Skills and MCP client
  studio/         Agent-written modules
  telegram/       Telegram channel and widgets
  renderer/       UI-schema renderers
  ui/             Shared themes and components
  db/ events/ api-client/ i18n/ config/
docker/           Dockerfile, production/dev Compose, .env.example
docs/             Module SDK, tool catalog, design guidelines, ADRs
```

The runtime fixture is `packages/module-runtime/test/fixtures/ping-module`. External packages and catalog live in `mosaicone-modules`; the shared template is in `templates/module/`. Studio and external module scaffolding both use it.

## Architecture

- Modules are installable packages, with `activate(ctx)` registering entities, tools, views, commands, automations and routes. Core has no domain-specific logic. Built-ins and trusted modules run in API/worker; isolated modules run in `module-host` (ADR-0009).
- Core requests: Zod controller → use case (transaction/outbox) → domain → Prisma repository. Every API write is audited via `@mosaic/core` interceptor (`@Audit` labels actions); agent writes use `PrismaToolCalls`.
- Agent runs on worker: `ContextBuilder` → model stream and tools → drafts or responses with views. Writes follow confirmation policy; reversible tools support Undo and destructive operations require confirmation according to the selected level.
- Chat, Telegram, MCP and voice use declarative UI schema. Web screens and slots can use SDK views or shared `@mosaic/ui` components with theme tokens.
- Built-ins never depend on external packages. Modules communicate through events or declared `ctx.modules.call` exports; each has its own schema.

## Conventions

- English documentation, ADRs, comments, commits and OpenAPI descriptions. README remains bilingual; localizations support Russian and English.
- Comments per `sr-comments`: explain why, one line, no final period. Folders kebab-case, components `PascalCase.tsx`, hooks `useCamelCase.ts`, other files kebab-case with role suffix. Named exports unless framework requires default.
- Use branded IDs, typed schemas, `env["KEY"]`, conditional spreads for optional fields, and no unsafe casts. `ky` pinned to 1.14.3 because 2.x causes hey-api body reuse errors and loses problem+json; generated client uses `// @ts-nocheck` to support consumers' compiler flags. Casts allowed in checked untyped JSON Schema/Nest metadata glue and the ID branding helper, per lint overrides.
- When CodeGraph MCP (`@colbymchenry/codegraph`) is available, use `codegraph_explore` for unfamiliar code or public functions before editing.

## Skills

| Task | Skill / reference |
|---|---|
| Module | `docs/module-sdk.md`, `modules/notes`; `sr-module` checklist only (Nest/Prisma templates do not apply) |
| API contract | `sr-api-chain`, Zod → OpenAPI → hey-api |
| Docker/deploy | `sr-docker` |
| Comments | `sr-comments` |
| Keep agent guide current | `sr-claudemd` |
| UI | `frontend-design`, `docs/design/GUIDELINES.md` |
| UI review | `web-design-guidelines`, `design:accessibility-review`, `design:design-critique`, `vercel-composition-patterns` |
| Transitions | `vercel-react-view-transitions` |
| UI copy/errors | `design:ux-copy` |
| Charts | `dataviz` |
| Dialogs | `sr-modals` |

## Rules

1. Use Bun only. Install dependencies in their owning package (`bun add <pkg> --cwd <path>`).
2. Take `userId` only from bound context, never request body, model input or callback data. Inaccessible records return 404.
3. Agent writes follow confirmation policy. Reversible writes may execute with Undo; MCP server consent and user-selected Auto/Auto+ follow ADR-0047. Shared writes require explicit confirmation even in Auto+.
4. Secrets stay out of prompts, logs and MCP; AES-256-GCM with key ID. Outbound requests use `guardedFetch`.
5. New module features update `faq.json`, `SKILL.md` and evals.
6. Long operations (agent, import, sync) use queues; API responds 202 with ID.
7. Generate the contract from Zod to OpenAPI 3.1 and hey-api. No manually edited `openapi.json`, handwritten API response types or direct API fetch in web, Mini App and MCP. Run `bun run codegen` with backend contract changes.
8. Conventional Commits (English, lowercase `type(scope): description`), types `feat`, `fix`, `ref`, `perf`, `docs`, `chore`, `test`, `security`. No generated attribution or co-author trailers. Commit only on request.
9. Update the relevant SDK, design guide or ADR when behaviour changes.
10. Module schema changes use new SQL migrations; applied migrations are immutable. Update Kysely types.
11. Scheduled agent jobs read and deliver; writes create drafts (ADR-0015).
12. Uploaded/generated files are artifacts. HTML/SVG use sandbox iframe without `allow-same-origin`; download links only, no public sharing. Memory is Markdown (ADR-0016, ADR-0018).
13. Screens, forms, widgets, reminders and commands must work without AI.
14. Audit every side effect; record model calls in `ai_usage` with source.
15. Stay within task scope; record larger architectural changes in ADRs.
16. Strict typing: `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noPropertyAccessFromIndexSignature`. Infer from Zod, generated client or Kysely. Use discriminated unions and exhaustive `switch` (`satisfies never`), branded IDs and `satisfies`. No `any`, `@ts-ignore`, `@ts-expect-error` without issue, unchecked assertions or non-null escape. Narrow `catch (error: unknown)`. Explicit return types for package exports. Run `typecheck`.
17. Errors use `application/problem+json` (RFC 9457), catalog code, params, request ID and `errors[].path`. Localize title, explanation and recovery action for each code in `packages/i18n`. Map provider errors to stable codes; redacted raw details only in Details. Module errors use package locales. See design guide §5.16.
18. Use frontend-design and shared UI. Search existing `@mosaic/ui`, shadcn/Base UI, Animate UI Base UI, then Cult UI before custom components. `bunx shadcn add` in `packages/ui` only; use Amber tokens, Phosphor and reduced motion. Review UI using the skills above.
19. Anonymous telemetry only after setup consent. Opt-out disables collection and network requests; `MOSAIC_TELEMETRY=off` locks it off (ADR-0021).
20. Changes to built-in tools (name, kind, reversibility or availability) update `docs/tools.md` in the same PR.
