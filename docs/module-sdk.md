# Module SDK

Author contract for `@mosaic/sdk` and `@mosaic/ui`. The exported types and Zod schemas define the API. Update this guide and its checked examples with contract changes. Localization examples use both supported languages. Use [`templates/module`](../templates/module) for a complete starting point.

## 1. Package

A `.mosaicmod` is a ZIP archive with the following files.

| Path | Contents |
|---|---|
| `mosaic-module.json` | Manifest |
| `backend/index.js` | ESM `defineBackend({ activate, deactivate? })` |
| `frontend/index.js` | ESM component exports, optional |
| `migrations/` | SQL migrations for `mod_<slug>` |
| `locales/ru.json`, `locales/en.json` | Module translations |
| `SKILL.md`, `faq.json` | Agent instructions and FAQ |
| `evals/*.yaml` | Agent evaluations (optional in archive) |
| `assets/` | Assets served at `/api/m/<slug>/assets/*` |
| `signature.json` | Optional Ed25519 signature (`alg`, `publicKey`, `value`) over content SHA-256 |

`bun run pack <id>` builds `src/backend/index.ts` and, when declared, `src/frontend/index.tsx`, validates the manifest and frontend, compiles styles, and writes `dist/modules/<slug>-<version>.mosaicmod`. The backend bundles dependencies; the frontend shares React and host libraries (§6). Built-in modules ship in `worker`, install on first startup and update when their manifest version increases. Bump the version on each change.

External packages live in [mosaicone-modules](https://github.com/Seeroy/mosaicone-modules), built against a pinned core commit. Their `bun run new` copies the shared template from that commit. Studio uses the same template in the core image. The catalog uses `@mosaic/module-pack/catalog` and `MODULE_CATALOG_URL`. Official signatures match `OFFICIAL_PUBLISHER_KEYS`; signing does not confer trust. `bun run pack keygen <file.pem>` creates a key and prints its fingerprint.

Agent-built packages use IDs `studio.<name>`, slugs `my-<name>` and `packModule` confinement (ADR-0046). Imports are allowlisted and remain inside the module; sources under `node_modules` prevent Bun macros. See `packages/studio/GUIDE.md` for the agent contract.

### 1.1 New package

1. In the modules repository, run `bun run new <slug>`, fill in the manifest and `changelog.json`, then `bun install`.
2. Replace template IDs, tool and view names, routes, tour targets, translations, instructions and evaluation cases. IDs use reverse-domain names; `mosaic.*` is reserved for built-ins.
3. Add SQL migrations, Kysely types, entities, tools, views and events. Keep `SKILL.md`, `faq.json` and evals current.
4. Run `bun run validate`, `bun run --cwd modules/<slug> typecheck`, `bun run lint` and `bun run build <slug>`. Release with `bun run bump <slug> patch|minor|major`.
5. Install via Settings → Modules or `bun run module install <file.mosaicmod>` in the hub. The CLI creates a 24-hour administrator approval request showing permissions and signature (ADR-0083). New packages default to isolated.
6. Run agent evaluations from the hub with `bun run evals <path>/evals/<slug>.yaml` and `EVAL_*`.

### 1.2 Tests

`@mosaic/sdk/testing` starts a Postgres 18 database per test file, sharing a Docker container across the run. The database uses the module schema and migrations. Stop it after tests.

```ts
import { startModuleDatabase } from "@mosaic/sdk/testing";

const database = await startModuleDatabase({
  slug: "template",
  migrations: new URL("../migrations/", import.meta.url),
});
await database.stop();
```

Examples: `templates/module` (storage, tools, views, search, links, exports); `modules/notes` (import, knowledge, errors); `modules/tasks` (entities, drafts, settings, automations, calendar); `modules/reminders` (scheduler, export). Provider fixture: `apps/api/test/fixtures/acme-provider`.

## 2. Manifest

```jsonc
// mosaic-module.json
{
  "manifestVersion": 1,
  "id": "mosaic.notes",
  "slug": "notes",
  "name": { "ru": "Заметки", "en": "Notes" },
  "version": "1.0.0",
  "description": { "ru": "Быстрые заметки и мысли", "en": "Quick notes and thoughts" },
  "keywords": ["замет", "запиш", "note"],
  "author": { "name": "Acme" },
  "license": "MIT",
  "tile": { "color": "notes", "icon": "note" },
  "engines": { "mosaic": ">=1.0.0" },
  "dependencies": { "mosaic.reminders": ">=0.4.0" },
  "optionalDependencies": { "mosaic.tasks": ">=0.5.0" },
  "permissions": {
    "network": [],
    "web": false,
    "secrets": [],
    "vault": false,
    "attachments": false,
    "oauth": [],
    "ai": { "roles": ["fast"], "dailyTokens": 50000 },
    "aiProvider": false,
    "scheduler": false,
    "artifacts": false,
    "notify": false,
    "notifyUrgent": false,
    "calendar": { "read": false, "write": false },
    "events": { "subscribe": ["mosaic.tasks/tasks.focus_completed"] },
    "modules": { "call": ["mosaic.reminders/createFor"] },
    "telegram": { "inbox": false },
    "memory": { "shared": "none" }        // none | read | write
  },
  "backend": { "entry": "backend/index.js" },
  "frontend": {
    "entry": "frontend/index.js",
    "contributes": {
      "screens": [{ "path": "/", "component": "NotesScreen",
                    "nav": { "group": "modules", "order": 30,
                             "title": { "ru": "Все", "en": "All" }, "icon": "note" } },
                  { "path": "/pinned", "component": "NotesScreen",
                    "nav": { "group": "modules", "order": 31, "title": { "ru": "Закреплённые", "en": "Pinned" },
                             "icon": "push-pin", "counter": "pinned" } },
                  { "path": "/:id", "component": "NotesScreen" }],
      "slots": [{ "slot": "today.sidebar", "component": "PinnedNotes", "order": 20 }],
      "entityLinks": [{ "entity": "note", "path": "/:id" }],
      "tour": { "title": { "ru": "Заметки", "en": "Notes" },
                "text": { "ru": "Мысли и ссылки в одном месте", "en": "Thoughts and links in one place" },
                "path": "/", "target": "add" }
    }
  },
  "exports": ["getPinned"],
  "events": { "publishes": ["notes.created", "notes.updated", "notes.deleted"] },
  "settingsSchema": [
    { "key": "autosave", "type": "boolean", "default": true, "label": { "ru": "Сохранять без черновика", "en": "Save without draft" } }
  ],
  "themes": [],
  "skill": "SKILL.md",
  "faq": "faq.json",
  "errors": { "NOTE_NOT_FOUND": { "status": 404 } }
}
```

Required: `manifestVersion`, `id`, `slug`, `name`, `version`, `description`, `author`, `license`, `tile`, `engines`, `backend`. Built-in slug equals the suffix of its `mosaic.*` ID. Other fields have defaults.

- Use a clear English description; the tool shelf shows it with both localized names. `keywords` allows up to 40 word prefixes of 3–30 characters; prefixes under four characters match whole words (ADR-0069).
- `tile.color` selects an existing theme palette key. Unknown keys fall back to amber. `tile.icon` and `nav.icon` use the SDK's `MODULE_ICONS`; unknown tile icons warn and render a cube, unknown nav icons fail validation.
- Screens and slots declare exactly one of `component` or `view`. View-only packages need no frontend entry. Screens use literal paths and parameters such as `/items/:id`. Navigation entries cannot contain parameters; multiple entries require localized titles and icons. `nav.order`, `nav.counter`, `nav.group` (`core` or `modules`) are optional.
- Register tools, entities, commands, views and automations in `activate(ctx)`. The manifest describes installation-time metadata, permissions, dependencies and frontend contributions.
- `themes` accepts up to 20 `{ id, name: { ru, en }, tokens }` entries. Invalid token sets are hidden. The owner adds a package theme before applying it.

Module icons: `archive`, `bank`, `barbell`, `bed`, `bell`, `bookmark-simple`, `books`, `brain`, `briefcase`, `calendar`, `car`, `chalkboard-teacher`, `chart-bar`, `chart-line`, `chart-pie`, `check`, `check-circle`, `clock`, `credit-card`, `currency-circle-dollar`, `device-mobile`, `download-simple`, `file`, `flag`, `folder`, `fork-knife`, `garage`, `gas-pump`, `gauge`, `gear`, `graduation-cap`, `heart`, `heartbeat`, `hourglass`, `house`, `kanban`, `lightbulb`, `list-checks`, `map-pin`, `moon`, `note`, `notebook`, `person-simple-run`, `piggy-bank`, `plug`, `pulse`, `push-pin`, `receipt`, `repeat`, `scales`, `star`, `sun`, `tag`, `target`, `ticket`, `timer`, `tire`, `tray`, `trophy`, `user-circle`, `users`, `wallet`, `wrench`.

### 2.1 Validation

`ManifestSchema` validates IDs, versions, closed permission/slot/role lists, screen links, navigation, tour targets, settings keys/options and theme count. Unknown permission keys fail; other unknown keys are stripped. Component screens require an entry point. Entity links target declared screens with one parameter; tours target screens without parameters. Custom errors require valid statuses and both translations.

Installation also checks engine/dependency versions, unique slug, signature, archive paths and entry files, and a 64 MB extracted-size limit. Activation checks registered views, entity links, subscriptions and question declarations against the manifest.

## 3. Backend

<!-- check:
import type { ModuleCtx, ToolDefinition, ViewDefinition, EntityDefinition, HttpRequest, HttpResponse, BriefSection } from "@mosaic/sdk";
declare const ReminderEntity: EntityDefinition;
declare const createReminder: ToolDefinition;
declare const snoozeReminder: ToolDefinition;
declare const upcomingView: ViewDefinition;
declare function listUpcoming(ctx: ModuleCtx, request: HttpRequest): Promise<HttpResponse>;
declare function dueLines(ctx: ModuleCtx, userId: string, date: string): Promise<BriefSection[]>;
-->
```ts
// src/backend/index.ts
import { defineBackend } from "@mosaic/sdk";

export default defineBackend({
  activate(ctx) {
    ctx.entities.register(ReminderEntity);
    ctx.tools.register([createReminder, snoozeReminder]);
    ctx.views.register([upcomingView]);
    ctx.commands.register({
      name: "soon",
      description: { ru: "Ближайшие напоминания", en: "Upcoming reminders" },
      run: async () => ({ tool: "reminders.list" }),
    });
    ctx.brief.register(({ userId, date }) => dueLines(ctx, userId, date));
    ctx.http.routes([{ method: "GET", path: "/upcoming", handler: (request) => listUpcoming(ctx, request) }]);
    // the core fires on time and writes the notification itself, nothing to register for the fire (ADR-0023)
  },
  deactivate() {},
});
```

### 3.1 `ctx`

The same SDK works in `api`, `worker` and `module-host`. Core calls go through `CoreGateway`, with RPC for isolated hosts. The manager collects contributions from `activate`; it removes them on deactivation. Use `deactivate` for module-owned resources only.

Always use the bound caller's `userId`, locale and timezone. The gateway rejects foreign IDs and user-scoped calls outside a bound invocation. Isolated invocations carry a signed 15-minute ticket. Scheduled work must use automations. Account rights and enabled state apply to all entry points except data export. Calls to unavailable modules return `MODULE_NOT_ALLOWED` or `MODULE_SWITCHED_OFF`.

| API | Purpose |
|---|---|
| `id`, `slug`, `version`, `process` | Module identity and runtime (`api`, `worker`, `host`) |
| `db<Database>()` | Kysely under the module schema role. Use handwritten table types |
| `kv.get/set/delete/list` | Per-user JSON values; growth counts toward storage quota |
| `config.get/all` | Manifest settings, defaults and decrypted secrets in their declared scope |
| `secrets.get` | Read declared secrets; outside user calls returns null for user secrets |
| `vault.get/set/replace/delete/names/refresh` | Module-managed encrypted secrets (§3.6) |
| `attachments.get/read/release` | Retained chat files (§3.7) |
| `entities.register` | Schema, draft evaluation and transactional commit (§3.2) |
| `tools.register` | Tool definitions (§3.3) |
| `views.register` | Localized UI views, IDs `<slug>.<name>` (§4) |
| `commands.register` | Bot and web commands (§5.3) |
| `brief.register`, `brief.scheduled` | Morning/evening brief providers; no model, up to four total action buttons owned by their module. Core supplies calendar events |
| `asks.register`, `asks.expect` | Follow-ups, missing fields and expected records (§3.4) |
| `counter.register` | Fast attention count, optionally `section` matching `nav.counter`; queried every minute; zero hidden |
| `search.register` | Keyword provider returning `{ id, title, snippet?, path?, ref? }`; three seconds per provider |
| `knowledge.register` | Project-tagged records (§3.5) |
| `links.register` | Record types, resolution and search (§5.6) |
| `http.routes` | `routes([{ method, path, handler, records? }])` under `/api/m/<slug>/*`. Handler receives `{ method, path, query, body, userId, locale, timeZone }`, returns `{ status, body, audit? }`. Exact paths, IDs in query, validate body; non-GET audited |
| `http.fetch` | Core-mediated outbound HTTPS, permission and network/rate checks |
| `events.emit/on/define` | Manifest events, validated payloads and idempotent subscribers (§9) |
| `scheduler.at/cancel/status/occurrences` | `at({ userId, key, at, timeZone, title, body?, rrule?, ref?, urgent? })`, `cancel(userId, key)`, `status(userId, keys)`, `occurrences({ at, timeZone, rrule?, from, to })` (max 500) |
| `scheduler.run/cancelRun` | `run({ userId, key, automation, at })`, `cancelRun({ userId, key, automation })`. One-off UTC run, same key moves it; ignores missed runs older than 12 hours |
| `calendar.registerLayer` | Module calendar layer with optional move, resize and completion |
| `calendar.events/calendars/freeSlots` | Own calendar reads |
| `calendar.createEvent/updateEvent/deleteEvent` | Calendar writes, modification restricted to module-created events |
| `export.register` | `register(async ({ userId, locale, timeZone }) => ({ data?, files?, calendar? }))`. Core exports raw tables separately; one provider per module, writes `export-error.txt` on failure |
| `automations.register` | Scheduled and manual automations (§9) |
| `ai.complete/transcribe/describeImage/generateImage` | `complete({ userId, role, prompt, system?, images? })`, `transcribe({ userId, audio, mime })`, `describeImage({ userId, image })`, `generateImage({ userId, prompt, size? })`. Returns `{ text, model }` or `{ image: { mime, data }, model }` |
| `ai.providers.register` | Provider adapters, fixed endpoints and permission checks |
| `artifacts.create/update/get/list` | Own artifacts, subject to quota and owner grant. `create({ userId, kind, title, content, mime?, language?, tags?, sourceRef? })`; `update(userId, id, { content, title?, note? })` creates a version |
| `notify.send/hold` | `send({ userId, title, body?, ref?, key?, actions?, urgent? })`, `hold(userId, until)` (`null` releases hold) |
| `exports.register` | `{ fn: async (args, { userId, caller, timeZone, locale }) => ... }`. Validate arguments and declare function names in manifest |
| `modules.call/link` | `call(moduleId, fn, args, { userId })` requires dependency, export and `modules.call` permission. `link({ module, entity, id })` returns local path or null |
| `drafts.create/get/discard` | `create({ userId, entity, payload })`, `get(userId, id)`, `discard(userId, id)`. Up to ten open drafts, 64 KB each, expire after 14 days. Only owner decision commits |
| `memory.read/write/append` | Module files `modules/<slug>.md` or `modules/<slug>/<name>.md` |
| `memory.shared` | Read/write general memory with grant; writes audited |
| `audit.note` | `module.<slug>.<action>` audit entry |
| `logger.info/warn/error` | Redacted logs tagged with module identity |

The SDK exports time and recurrence helpers, `invalidRequest`, `NOT_FOUND`, `likePattern`, `uuidsOf`, `refType`, `parseRefType`, `dictionaryOf`, `translatorOf`, `callLine`, `clipLine`, `describeWhen`, `aiErrorCode`, `ManifestSchema`, `FaqSchema` and Kysely types. For signatures see `packages/sdk/src`.

Runtime constraints:

- `http.fetch({ url, method?, headers?, body?, timeoutMs?, maxBytes? })` accepts HTTPS only, allowed hosts, no private IPs, up to three revalidated redirects, 1 MB request and 5 MB response (max 15 MB), 20-second default timeout (max 30). Drops host/cookie/connection headers and `set-cookie`; cross-host redirect strips headers and rejects a body. 4xx/5xx are normal responses. `web` permission also requires account web access; network limits return `MODULE_NETWORK_RATE_LIMITED`.
- `notify.send` deduplicates on module `key`, updates Telegram in place and supports up to four own-tool or navigation buttons. Tool buttons follow write policy. `urgent` bypasses quiet hours and hold. `hold` needs `notifyUrgent` and delays other nonurgent Telegram notifications for up to 12 hours.
- `scheduler.at` supports `FREQ` DAILY/WEEKLY/MONTHLY/YEARLY, `INTERVAL`, weekly `BYDAY`, `COUNT` or `UNTIL`. `ref` names a module record. `urgent` requires `notifyUrgent`; bypasses quiet hours and focus and falls back to Web Push. The core sends notifications without invoking the module.
- Calendar layer IDs are `<slug>.<id>`; `load` receives UTC range, locale and timezone, returns wall-clock items `{ id, title, start, end, allDay, done?, movable?, ref?, actions? }`. Up to three own-tool actions. `move`/`resize` use reversible tools; `complete` supports checkbox/Undo. Own event writes are audited.
- AI accepts `chat`, `fast`, `vision`, `voice`, `image` by declared role. Completion supports up to four 4 MB PNG/JPEG/WebP images; transcription up to 20 MB; generation sizes 1024x1024, 1536x1024, 1024x1536. Keys stay in core. `ai_usage` records `module:<slug>` or `module:<slug>:<automation>`. Account, module, automation, daily token and image limits apply with shared in-flight reservations. Handle `aiErrorCode(error)` and provide a non-AI fallback. See ADR-0044, ADR-0057 and ADR-0063.
- Isolated modules additionally need owner grants for `artifacts`, `attachments` and `ai.providers` (`MODULE_GRANT_REQUIRED`, ADR-0039). Provider endpoints are fixed, listed in `network` without wildcards. Core sends keys; isolated listing/balance hooks receive empty keys and can only GET/HEAD; catalogs are not transferred.
- `ctx.artifacts` checks account file and storage quotas; KV and new vault names also count. Module table storage is measured hourly, but own-schema writes are not rejected by quota. `PermissionDenied` carries refusal codes.
- `ctx.secrets.oauth`, `ctx.web`, `ctx.media`, `ctx.refs`, `ctx.telegram` are planned, not implemented. Their manifest permissions may be reserved.

### 3.2 Entities

<!-- check:
import type { DraftEvaluation, EntityCommitResult, EntityRunContext } from "@mosaic/sdk";
import type { Kysely } from "kysely";
interface Payload { text: string; fireAt: string }
declare function findDuplicates(ctx: EntityRunContext, payload: Payload): Promise<DraftEvaluation>;
declare function insertReminder(ctx: EntityRunContext, payload: Payload, tx: Kysely<unknown>): Promise<EntityCommitResult>;
-->
```ts
import { defineEntity } from "@mosaic/sdk";
import { z } from "zod";

export const ReminderEntity = defineEntity({
  name: "reminder",
  title: { ru: "Напоминание", en: "Reminder" },
  schema: z.object({
    text: z.string().min(1).max(500).describe("What to remind about, short, in the user's language"),
    fireAt: z.string().meta({ format: "local-date-time" }).describe("Wall-clock time YYYY-MM-DDTHH:mm"),
    repeat: z.string().optional().describe("RRULE if the user asked for repetition"),
  }),
  card: "reminders.draft-card",
  events: { created: "reminders.created" },
  evaluate: (ctx, payload) => findDuplicates(ctx, payload),
  commit: (ctx, payload, tx) => insertReminder(ctx, payload, tx),
});
```

Use one Zod schema for payload, draft form and route/tool validation. Names use camelCase. A draft-only tool is `read` without `lookup`. `ctx.drafts.create` and `useDraft` propose drafts; confirmation commits them. `evaluate` returns `{ duplicateOf?, note? }`, `commit` receives the module transaction and returns `{ id, updated? }`. The runtime emits declared `created`/`updated` events with `{ id, entity }` after commit. `card` refers to a view accepting the payload.

### 3.3 Tools

<!-- check:
import type { ToolRunContext } from "@mosaic/sdk";
declare function taskTitle(ctx: ToolRunContext, id: string): Promise<string>;
declare function setDone(ctx: ToolRunContext, id: string, done: boolean): Promise<void>;
-->
```ts
import { defineTool } from "@mosaic/sdk";
import { z } from "zod";

export const completeTask = defineTool({
  name: "tasks.complete",
  label: { ru: "Отметить задачу выполненной", en: "Complete a task" },
  summary: ({ input, ctx }) => taskTitle(ctx, input.taskId),
  description: "Mark a task as done. Use the task id from the context or from tasks.search",
  kind: "write",
  reversible: true,
  input: z.object({ taskId: z.uuid() }),
  run: ({ input, ctx }) => setDone(ctx, input.taskId, true),
  undo: ({ input, ctx }) => setDone(ctx, input.taskId, false),
});
```

- Name `<slug>.<verb>`; models see `<slug>__<verb>`. `label: { ru, en }` is required. Optional read-only `summary` has five seconds, is redacted and clipped to a line.
- `kind`: `read`, `write`, `destructive`. Non-reversible writes without an entity and destructive tools require `preview` (`summary` or `properties`). Reversible writes require `undo` and allow 10 minutes to undo.
- `lookup: true` is reserved for pure reads; no drafts, KV writes or model calls. Ask Search sees only lookup tools.
- Caller identity, locale, timezone and abort signal come from core. `run`, `undo`, `preview` have 30 seconds; widget reads have eight seconds and reject AI with `AI_REFUSED_IN_WIDGET`.
- Errors are redacted and clipped to 2000 characters; results to 12k. Paginate large results. Use `ModuleError` for localized expected failures.
- Return local `path` for records, e.g. `/m/<slug>/<id>`. The model links to records, Telegram shows buttons. Unsafe encoded or external-looking paths are rendered as text (ADR-0082).
- Test and evaluate each tool.

### 3.4 Agent questions

<!-- check:
import type { ModuleCtx } from "@mosaic/sdk";
declare const ctx: ModuleCtx;
-->
```ts
ctx.asks.register({
  intakes: [{
    id: "task",
    tool: "tasks.create",
    title: { ru: "Задача", en: "Task" },
    about: "Something the owner has to do",
    fields: ["title", "dueOn"],
    textField: "title",
  }],
  followUps: [{
    id: "remind",
    after: "tasks.create",
    offer: "mosaic.reminders/reminder",
    question: { ru: "Напомнить о задаче «{title}»?", en: "Remind you of \"{title}\"?" },
    when: ["dueOn"],
    ahead: ["dueOn"],
    unless: ["repeat"],
    prefill: { text: "{title}", at: "{dueOn}T10:00" },
  }],
  missing: [{
    id: "due",
    after: "tasks.create",
    field: "dueOn",
    question: { ru: "Когда сделать «{title}»?", en: "When is \"{title}\" due?" },
    input: "date",                   // text | number | date
    choices: [{ label: { ru: "Завтра", en: "Tomorrow" }, value: "$tomorrow" }],
    fill: { tool: "tasks.reschedule", input: { id: "{id}" }, field: "dueOn" },
  }],
});

ctx.asks.expect(async ({ userId, date, timeZone, locale }) => [
  { id: "tomorrow", intake: "task", question: "What needs to be done tomorrow?", filled: false },
]);
```

`intakes` declare a write tool, fields and text fallback. `followUps` and `missing` use placeholders from successful write input/output. Skip questions if a placeholder is missing. Routes may declare `records: "<tool>"`; entities use `recordedAs` for newly saved drafts. Both must name an own write tool. A date-time input uses `.meta({ format: "local-date-time" })` and `.describe()` for the model. Cross-module intakes need a dependency, `modules.call` permission and target export; unavailable targets are skipped. Translate `asks.<field>` labels. Expectation providers return up to ten entries without AI (ADR-0052).

### 3.5 Project knowledge

<!-- check:
import type { KnowledgeRecord, ModuleCtx } from "@mosaic/sdk";
declare const ctx: ModuleCtx;
declare const id: string, title: string, text: string, total: number;
-->
```ts
ctx.knowledge.register({
  id: "tagged",
  records: async ({ userId, tag, words, limit }) => ({
    records: [{ id, title, text, path: `/m/notes/${id}` }],
    total,
  }),
});
```

Register a provider for project-tagged records; `tag` is lowercase without `#`, at most 30 characters. `words` contains case-insensitive word stems. Empty words list returns recent records; exclude archived/deleted ones. Project Hub chats and their background tasks request providers in parallel with a three-second timeout. See `modules/notes` and ADR-0061.

### 3.6 Module-managed secrets

<!-- check:
import type { ModuleCtx } from "@mosaic/sdk";
import { z } from "zod";
declare const ctx: ModuleCtx;
declare const userId: string;
declare function exchange(refreshToken: string, signal: AbortSignal): Promise<{ refresh: string; access: string; expiresAt: number }>;
-->
```ts
const Tokens = z.object({ refresh: z.string(), access: z.string(), expiresAt: z.number() });

let entry = await ctx.vault.get(userId, "account");
if (entry && Tokens.parse(JSON.parse(entry.value)).expiresAt < Date.now() + 60_000) {
  entry = await ctx.vault.refresh(userId, "account", entry.revision, async (current, signal) =>
    JSON.stringify(await exchange(Tokens.parse(JSON.parse(current)).refresh, signal)),
  );
}
```

`ctx.vault` stores per-user/module AES-256-GCM values with key ID and random revision. No values in prompts, logs, exports, MCP or tool results. Audit names only. Names match `^[a-z0-9][a-z0-9_.:-]{0,63}$`, at most 100 per module, 16 KB per value. `get` returns `{ value, revision }`; `set` overwrites, `replace` compares revision. `refresh` renews once across processes and concurrent calls, returns current value for stale revisions, or null if missing. Renew gets the previous value and a 20-second signal; failures release the lease. Group related token fields in JSON (ADR-0071).

### 3.7 Chat attachments

<!-- check:
import { defineTool, type ModuleCtx } from "@mosaic/sdk";
import { z } from "zod";
declare const ctx: ModuleCtx;
-->
```ts
export const addPurchase = defineTool({
  name: "shop.add_purchase",
  label: { ru: "Записать покупку", en: "Add a purchase" },
  description: "Propose a purchase. Attaches the receipt photo the owner has just sent, if there is one",
  kind: "read",
  input: z.object({ title: z.string() }),
  run: async ({ input, ctx: run }) => {
    const files = (await run.attachments?.list()) ?? [];
    const photo = files.find((file) => file.current && file.mime.startsWith("image/"));
    const kept = photo ? await run.attachments?.keep(photo.id) : undefined;
    const draft = await ctx.drafts.create({
      userId: run.userId,
      entity: "purchase",
      payload: { title: input.title, ...(kept && { receiptId: kept.id }) },
    });
    return { draftId: draft.id };
  },
});
```

`run.attachments.list()` lists up to 20 current-conversation user uploads, latest first, with `current` for the triggering message. `keep(id)` retains a file for the module and returns `{ id, name, mime, size, path }`. No library or other conversation access. Unavailable in lookup, screen, automation or MCP calls and without permission. `ctx.attachments.get/read/release` operate only on retained files; reads allow 20 MB. Owner deletion removes access. Keep/read/release are audited. Entity file fields use `z.uuid().meta({ format: "attachment" })`, retained before creating the draft.

### 3.8 File results

Save a report with `ctx.artifacts.create` and return `artifact` in the tool result. The runtime verifies module ownership and shows one file card or Telegram attachment (ADR-0075).

### 3.9 Module errors

```ts
import { defineErrors, ModuleError } from "@mosaic/sdk";

const refuse = defineErrors(["CHECKLIST_FULL"]);
throw refuse("CHECKLIST_FULL", { max: 50 }, "A checklist holds at most 50 items");
```

Declare `errors` in the manifest with `UPPER_SNAKE_CASE` codes (max 64 codes, 64 characters each) and status `400`, `403`, `404`, `409`, `410`, `422`, `429`, `502` or `503`. Both locales need `title`, `explanation`, `action`. `defineErrors` or `ModuleError` takes code, params and a developer/model message. Core prefixes `mod.<slug>.<CODE>` and sends problem+json with status, params and localized texts. Params: at most eight strings/numbers/booleans, names `[a-z][A-Za-z0-9]*` max 32, strings sanitized to 200 characters. Render as text. Unknown codes and unexpected exceptions return `MODULE_ACTION_FAILED`.

## 4. UI schema

Use views for chat, Telegram, voice and MCP; web screens and slots can use views or React components. `UiNodeSchema` in `packages/renderer/src/schema.ts` is authoritative.

### 4.1 Views

<!-- check:
import type { ViewRunContext } from "@mosaic/sdk";
interface Today { items: Array<{ id: string; title: string; dueLabel: string; overdue: boolean }> }
declare function loadToday(ctx: ViewRunContext, date: string | undefined): Promise<Today>;
-->
```ts
import { defineView } from "@mosaic/sdk";
import { z } from "zod";

export const todayView = defineView({
  id: "tasks.today",
  title: { ru: "Задачи на сегодня", en: "Tasks of today" },
  params: z.object({ date: z.iso.date().optional() }),
  widget: { kind: "list", maxItems: 6 },
  load: ({ params, ctx }) => loadToday(ctx, params.date),
  render: (data, t) => ({
    type: "card",
    title: t("today.title"),
    sub: t("today.count", { n: data.items.length }),
    children: [
      data.items.length === 0
        ? { type: "empty", title: t("today.empty"), icon: "check-circle" }
        : {
            type: "list",
            items: data.items.map((task) => ({
              type: "row",
              title: task.title,
              meta: task.dueLabel,
              icon: task.overdue ? "warning-circle" : "circle",
              ...(task.overdue && { tone: "down" }),
              actions: [{ type: "button", label: t("done"), action: { tool: "tasks.complete", input: { taskId: task.id } } }],
            })),
          },
    ],
    footer: { type: "link", label: t("open"), to: "/m/tasks" },
  }),
});
```

Register views with `<slug>.<name>` IDs, Zod params, data loader and localized render function. The core reloads the view for each request and renders for its channel. Widget metadata can select a Telegram template.

### 4.2 Nodes

| `type` | Fields |
|---|---|
| `card` | `title`, `sub?`, `children?`, `actions?` (buttons), `footer?` (node) |
| `section` | `title`, `children?` |
| `stat` | `label`, `value` (string), `trend?: { text, tone }`, `spark?: number[]` |
| `list` | `items` (nodes `row`) |
| `row` | `title`, `icon?`, `meta?`, `note?`, `to?`, `tone?`, `badges?`, `actions?` |
| `table` | `columns: string[]`, `rows: string[][]` |
| `kv` | `items: [{ label, value }]` |
| `chart` | `kind` (`bar`, `line`, `area`, `sparkline`), `values: number[]`, `label?`, `labels?`, `unit?` (max 12 chars) |
| `meter` | `value`, `max`, `label?` |
| `badge` | `text`, `tone` |
| `text` | `text` |
| `button` | `label`, `action` (§4.3), `variant?` (`primary`, `ghost`, `danger`) |
| `link` | `label`, `to` |
| `form` | `title?`, `fields` (max 40: `{ name, label, kind, value?, required?, nullable?, options?: [{ value, label }], hint? }`), `submit: { label, action: { tool, input } }` |
| `empty` | `title`, `text?`, `icon?` |
| `divider` | — |
| `page` | `title`, `sub?`, `actions?`, `children?` |
| `tabs` | `tabs` (1–8: `{ id, label, icon?, count?, children }`), `active?` |
| `board` | `columns` (max 8: `{ id, title, tone?, items }`, items are `row`) |
| `calendar` | `month` (`YYYY-MM`), `items: [{ date, title, tone?, to? }]` |
| `split` | `main`, `side` |
| `timeline` | `items: [{ start, end?, title, status?, action? }]` (`HH:mm`; `status`: `open`, `overdue`, `done`), `now?` |

`tone` is one of `up`, `deg`, `down`, `mnt`, `acc`, `mut`. The form allows `text`, `textarea`, `number`, `boolean`, `select`, `date`, `time`, `datetime`, `tags`. Only declared form fields can be added to `submit.action.input`; fixed keys cannot change. `icon` uses the UI icon set. Tables degrade to lists in Telegram widgets; rich messages use compact tables. Charts use accessible labels and current values; only sparklines are supported in widgets. Screen nodes degrade to headings/lists on text channels.

### 4.3 Actions

```ts
type Action =
  | { tool: string; input: unknown }
  | { open: string; params?: unknown }
  | { navigate: string }
  | { ask: string };
```

`show_view` stores the tree, ID and parameters in `tool_call.view`; the model receives text rendering. `POST /api/tool-calls/:id/view-action` accepts only actions in that tree, scoped to own module tools. Reads/reversible actions execute immediately; other writes confirm. Refresh the view after write, confirmation or undo. `open` adds a new view; `navigate`/`ask` are client actions. Telegram uses short tokens in callbacks and `widget_query`, stored in Redis for seven days with owner identity. Audit button writes.

### 4.4 `tg-widget`

Templates in `packages/renderer/src/widgets/` are at most 4 KB after zlib; `chat_data` is at most 1024 bytes. `fitData` truncates lists with a Mini App link. Widget kinds: `list`, `stat`, `card`, `draft`. If disabled, unsupported or sending fails, use rich messages and inline buttons. `widget_instance` updates on interaction, draft decisions and undo. Event-driven refresh is not implemented.

### 4.5 Draft cards

Entity drafts live in `module_draft`. The core renders `entity.card` with a three-second timeout and falls back to a field list. JSON Schema drives editing; labels use `entities.<entity>.<field>` or schema title. Validate at creation, edit and commit; failed commits remain pending. Include a distinct `sub` for batched Telegram drafts.

`POST /api/module-actions` accepts `{ module, tool, input }` for own tools. Reads execute, reversible writes allow ten-minute Undo at `POST /api/drafts/<id>/undo`, other writes show confirmation preview. Draft endpoints: `GET|POST /api/drafts`, `PATCH /api/drafts/<id>`, `POST /api/drafts/<id>/decision`. `useDraft(entity)` provides screen draft editing. See ADR-0027, ADR-0036 and ADR-0084.

## 5. Contributions

### 5.1 Screens

Declare `frontend.contributes.screens` under `/m/<slug>`, with `component` or own `view`, optional navigation. Every list with an item dialog should have a corresponding `/:id` screen and `useLinkedItem`. Module subsections have localized titles, icons, order and optional counters.

### 5.2 Slots

| Slot | Placement | Props |
|---|---|---|
| `home.widgets` | Home widget catalog | `{ size: "normal" }` |
| `home.hero` | Inside home hero; replaces default goal count | `{ date }` |
| `home.side` | Next to hero in default layout | `{ date }` |
| `home.metrics` | Home metrics strip | `{ date }` |
| `today.sidebar` | Calendar Today panel | `{ date }` |
| `onboarding.import` | Setup import step | — |
| `calendar.event.panel` | Event details | `{ eventId }` |
| `chat.composer` | Above chat input | `{ conversationId }` |
| `chat.message.actions` | Message actions | `{ messageId }`; components also receive `{ text }` |
| `sidebar.footer` | Sidebar footer | `{ collapsed? }` |
| `header.status` | Header short status; hidden on mobile | — |
| `settings.section` | Settings → Modules | — |

Slots are a closed SDK list. View slots work without a frontend bundle via `POST /api/module-ui/<slug>/views`. Owners can pin any chat view on Home. For long operations, persist status, emit an event and return HTTP 202. Handle the event in `worker`, lock the record (`FOR UPDATE`) and check status for idempotent retries. See notes import.

### 5.3 Commands

`ctx.commands.register({ name, description: { ru, en }, run({ args, ctx }) })` registers built-in `/<name>` or external `/<slug>_<name>` commands. Lowercase letters/digits, max 31 characters; core names reserved. Return `{ reply }` or `{ tool, input? }` targeting an own tool. The core executes under write policy. Active commands appear in Telegram menu, command palette and chat slash menu for permitted accounts.

### 5.4 Settings

`settingsSchema` fields: `{ key, type, label: { ru, en }, scope?, default?, options? }`. Types: `string`, `number`, `boolean`, `select`, `multiselect`, `secret`, `time` (`HH:mm`), `cron`. Selects require options; internal values need translated labels. Scope `user` by default, `instance` only for administrator-managed settings. Secrets have no default and return only `{ set: true }` to the browser. `GET|PUT /api/modules/packages/<slug>/settings` validates values; null clears them. Read via `ctx.config`; audit only changed key names. API tokens cannot be entered here.

### 5.5 Localization

`useT()` and view `t()` read only the package's locale dictionary. Frontend messages come from `GET /api/module-ui/<slug>/messages`. Support `ru` and `en`.

### 5.6 Record links

<!-- check:
import { type ModuleCtx, uuidsOf } from "@mosaic/sdk";
declare const ctx: ModuleCtx;
type Item = { id: string; title: string };
declare const store: {
  byIds(userId: string, ids: string[]): Promise<Item[]>;
  find(userId: string, words: string, limit: number): Promise<Item[]>;
};
-->
```ts
ctx.links.register({
  entity: "item",
  title: { ru: "Дело", en: "Thing" },
  icon: "check-circle",
  resolve: ({ userId, ids }) => store.byIds(userId, uuidsOf(ids)),
  search: ({ userId, query, limit }) => store.find(userId, query, limit),
});
```

<!-- check:
import type { ModuleCtx } from "@mosaic/sdk";
declare const ctx: ModuleCtx;
declare const id: string, userId: string;
-->
```ts
await ctx.modules.call("mosaic.reminders", "createFor", {
  ref: { module: "mosaic.tasks", entity: "task", id },
  title: "Renew the pass",
  at: "2026-12-04T10:00",
  repeat: { every: "week", interval: 1, weekdays: ["MO"] },
}, { userId });                        // → { id }
```

`EntityRef` is `{ module, entity, id }`; notifications and calendar items use `{ type: refType(module, entity), id }`. Declare `frontend.contributes.entityLinks` with one route parameter. Core resolves links without reading module tables. The destination verifies ownership. Use `ctx.links.register` for linkable records; resolve and search use caller ID and return `{ id, title, subtitle?, muted? }`, omit inaccessible IDs, return within three seconds (labels clipped to 300 characters). `RelatedRecords` from `@mosaic/sdk/frontend` supplies the UI. Core stores undirected links and resolves live titles; deleted records remain marked until unlink, unavailable modules are marked. Removing module data removes links.

Use dependencies (or optional dependencies with graceful error handling) and `permissions.modules.call` for cross-module exports. Reminders use `createFor` on `mosaic.reminders` with own references; duplicate calls return existing reminders. `automatic: false` indicates a user request. Related reminder exports: `listAbout`, `closeAbout`, `reopenAbout`, `removeAbout`, `copyAbout` operate on caller-owned references. See built-in tasks for recurring task behaviour.

Tasks and notes expose `createFor`, `listFor`, `removeFor`; tasks also expose `updateFor`. The caller's module must match `ref.module`. Task creation is idempotent per reference; note creation per reference/title. Note removal only removes notes untouched since creation. `mosaic.tasks/tasks.sourced_changed` signals changes; reread `listFor` and compare rather than trusting event order. See public exports in `modules/tasks` and `modules/notes`.

### 5.7 Tour step

`frontend.contributes.tour` declares one tour step for an enabled module with `/`: localized `title` (60 characters), `text` (320), `path` to a parameterless screen (default `/`), optional `target` matching `data-tour="<slug>.<target>"`. Falls back to navigation tile or screen if the target is missing.

## 6. Frontend

### 6.1 Loading

Core loads the frontend ESM bundle by versioned URL; its `components` export maps component names to React components. Use shared React, React DOM, TanStack Query, `@mosaic/sdk/frontend` and the public `@mosaic/ui` entry points. Root `@mosaic/sdk` is type-only in frontend code.

### 6.2 Runtime

Host libraries are provided from `window.Mosaic.modules`; React DOM and modals use package-scoped wrappers. See `packages/module-pack` and `packages/sdk/src/frontend` for available exports and `@mosaic/ui` for component props.

| Hook | Purpose |
|---|---|
| `useModuleApi()` | Zod-validated `get(path, schema, query?)` and `send(method, path, schema, { body?, query? })`; errors are `ModuleApiError` |
| `useT()`, `useLocale()` | Locale dictionary and current locale |
| `useNavigate()` | App navigation, including replace |
| `useLinkedItem(base, id)` | Item dialog route with history-aware close |
| `useAction()` | Run action under write policy, display views and errors |
| `useDraft(entity)` | Propose editable draft and confirm/decline |
| `useToast()` | Success/Undo or localized error toast |
| `useModuleQueryKey()` | Query key prefixed by module for invalidation |
| `useLastOpened(value)` | Preserve dialog value during exit and identify new openings |

Action/draft outcomes: `done` (with result), `declined`, `waiting`, `failed`. SSE `GET /api/module-ui/changes` invalidates module queries and views on events and re-reads on reconnect. Writes without events require explicit refetch; action/draft helpers invalidate automatically. `localeStrings`, `addDays` and `RelatedRecords` are also exported.

<!-- check:
import { useModuleApi, useModuleQueryKey } from "@mosaic/sdk/frontend";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
const Items = z.object({ items: z.array(z.string()) });
-->
```tsx
const api = useModuleApi();
const key = useModuleQueryKey();
const items = useQuery({ queryKey: key("items"), queryFn: () => api.get("/items", Items) });
```

Use shared UI components for forms, chart readouts, rows, photo heroes, date ranges, progress pills and swipe actions. See the [design guide](design/GUIDELINES.md). Seven series colors come from `@mosaic/ui/lib/series` (`seriesTone`, `seriesColor`, `SERIES`); label categories and group overflow. `readQrCode(Blob)` decodes images locally.

### 6.3 Props

`ScreenProps` contains `{ path, params, query }`. View-based screens merge path params over query params; values are strings and the Zod params schema performs conversion. Slot components get the props in §5.2.

### 6.4 Bundle limits

`bun run pack` rejects hardcoded colors, direct `fetch`/`XMLHttpRequest` and bundles over 1 MiB excluding compiled styles. Use `useModuleApi`, shared UI and theme tokens. Do not ship custom CSS or third-party UI kits. Installation does not repeat external frontend source checks.

### 6.5 Styles

Tailwind compiles package sources (excluding backend) and `@mosaic/ui`, appending styles to the bundle. Classes must be whole strings. Use theme tokens; scope is `data-mosaic-package="<slug>"` with `display: contents`. Use `gap` instead of parent `space-y-*` across slot wrappers. UI portals, `defineModal` and `createPortal` retain scope; confirm/prompt dialogs belong to core. Styles load with the first component and are removed on disable/uninstall. Rebuild packages against updated UI when needed (ADR-0068).

## 7. Data and sharing

- Core creates `mod_<slug>` schema and role. Migrations use `migrations/NNNN_<name>.sql`, ordered, transactional and checksum-verified in `_migrations`. Use module connection rather than `SET ROLE`. Never edit applied migrations.
- User tables have `user_id uuid NOT NULL`, IDs `uuid DEFAULT uuidv7()`, `timestamptz`, and user-scoped unique keys/indexes. Omit schema qualification; slug hyphens become underscores. Update Kysely types with migrations.
- RLS scopes reads/writes to bound users. Child tables without `user_id` inherit parent visibility; other tables are shared dictionaries and cannot hold private rows. Core installs cross-account FK triggers; mismatches raise `foreign_key_violation`. Queries must still filter by user ID. RLS protects against bugs in cooperative code; superuser test databases bypass it.
- Sharing uses manifest `shares`, `ctx.shares.describe`, `received` and `open`. Queries filter by `shared.ownerId`. Share access is restricted to approved interactive entry points; no export, brief, job, automation, API-token or widget access. A write/destructive tool needs `sharedTarget`, write grant and confirmation at every level. Audit via `shared.log`, publish with `shared.emit` for owner while retaining actor. Both report a finished write, so they still work for 30 seconds after a grant opened to write is revoked. `ShareButton` opens the core sharing UI.
- `record: true` permits root record edits except `ownerColumns`, protected by trigger. Child tables without `user_id` cannot be shared. Read-only grant returns `SHARE_READ_ONLY`; record deletion ends grants with `ctx.shares.end`. See ADR-0079 and `modules/notes/src/backend/shared-notes.ts`.
- Calendar shares are core-managed and invisible to ordinary module calendar calls. Module-created shared calendar events are read-only to recipients.
- Disable keeps data; uninstall offers keep or `DROP SCHEMA ... CASCADE`. Backup includes module schemas via `pg_dump`; account exports/deletion include user-scoped children (ADR-0081).

## 8. Permissions and trust

| Permission | Access |
|---|---|
| `network` | HTTPS hosts, optional ports and `*.domain` subdomains (bare domain separate) |
| `web`, `oauth`, `telegram.inbox` | Reserved |
| `secrets` | Named secrets |
| `vault` | Module-managed secrets |
| `attachments` | Retained conversation files |
| `ai` | Declared roles and daily token budget |
| `aiProvider` | Register AI providers |
| `scheduler` | Schedule notifications and automations |
| `artifacts` | Module artifacts |
| `notify`, `notifyUrgent` | Notifications, holds and urgent delivery |
| `events.subscribe` | Declared module/core events |
| `modules.call` | Declared exports and intakes |
| `memory.shared` | General memory read/write |
| `calendar.read`, `calendar.write` | Own calendar data; module layers need no permission |

Built-in and trusted modules run in `api` and `worker`. Isolated modules run in `module-host` with scrubbed environment and schema role, and reach core through authenticated `<slug>.core.sock` using `MODULE_CORE_TOKEN`. Worker owns host lifecycle, `status`/`last_error` and Redis readiness. The core checks permissions at every gateway call. OS isolation is a separate proposal (ADR-0080). Grants are required for isolated artifact, attachment and AI-provider access.

Installation shows full scopes and highlights new rights on updates. Elevated permissions include network, attachments, OAuth, inbox, AI providers, urgent notifications, calendar writes, shared memory writes and AI over 100,000 tokens/day.

## 9. Automations, events and FAQ

<!-- check:
import { defineAutomation, type ModuleCtx } from "@mosaic/sdk";
import { z } from "zod";
declare const ctx: ModuleCtx;
-->
```ts
ctx.automations.register(defineAutomation({
  key: "brief.morning",
  title: { ru: "Утренняя сводка", en: "Morning brief" },
  trigger: { cron: "30 8 * * *", timeZone: "user" },
  params: z.object({ include: z.array(z.string()).default([]) }),
  usesAi: false,
  defaultMode: "on",
  run: async ({ params, ctx }) => { /* ctx: userId, locale, timeZone, trigger, signal; ten-minute timeout */ },
}));
```

Cron supports daily, weekday and monthly schedules (day 1–28). The worker creates per-user `scheduled_fire` rows with `automation:<slug>` source. Use user timezone; owner may change daily time or pause. `defaultMode: "off"` starts paused. Manual trigger has no schedule and runs via `POST /api/automations/module/:slug/:key/run` (202, audit result). Dispatch after transaction commit; skip missed runs older than 12 hours. Parameters currently use schema defaults. Ten-minute runtime; `usesAi` requires AI permission.

Declare event names in `events.publishes`. `ctx.events.define(type, { version, payload })` validates Zod payloads and selects version; defaults to version 1. Use full `<id>/<type>` names for module events, and `permissions.events.subscribe` for foreign events. Handlers run in worker and must be idempotent. Core relay enqueues events after module calls; module roles cannot write the core outbox directly.

`faq.json` follows `FaqSchema`: `{ "items": [{ "q": { "ru", "en" }, "a": { "ru", "en" } }] }`. Invalid or oversized (32 KB) FAQs are skipped with a warning. `SKILL.md` (8 KB max) supplies agent instructions; put tool selection guidance in the first 1200 characters sent in system context. Update both and evals when adding functionality.
