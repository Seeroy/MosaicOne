import type { Kysely } from "kysely";
import type { z } from "zod";
import type {
  AiCallAnswer,
  AiCallRequest,
  AiDescribeRequest,
  AiImageAnswer,
  AiImageRequest,
  AiTranscribeRequest,
} from "./ai-call.ts";
import type { ProviderDefinition } from "./ai.ts";
import type { AskDeclarationsInput, ExpectationProvider } from "./asks.ts";
import type { ModuleAttachments } from "./attachments.ts";
import type { AutomationDefinition } from "./automation.ts";
import type { BriefEdition, BriefProvider, CounterProvider } from "./brief.ts";
import type {
  CalendarEventInfo,
  CalendarLayer,
  ModuleCalendarInfo,
  ModuleEventFields,
  ModuleEventPatch,
  ModuleEventTarget,
} from "./calendar.ts";
import type { CommandDefinition } from "./command.ts";
import type { JsonObject, JsonValue, Logger, ProcessName } from "./common.ts";
import type { DataExportProvider } from "./data-export.ts";
import type { ModuleDraftInfo, ModuleDraftRequest } from "./drafts.ts";
import type { EntityDefinition } from "./entity.ts";
import type { ExportHandler } from "./exports.ts";
import type { HttpRoute } from "./http.ts";
import type { LinkableKind } from "./links.ts";
import type { ArtifactKindName, ModuleArtifact, ModuleArtifactInput } from "./module-artifacts.ts";
import type { DefinedEvent, ModuleEventHandler } from "./module-events.ts";
import type { NotifyRequest } from "./notify.ts";
import type { ModuleFetchRequest, ModuleFetchResponse } from "./outbound.ts";
import type { EntityRef } from "./ref.ts";
import type { OccurrencesRequest, ScheduleRequest, ScheduleState } from "./scheduler.ts";
import type { KnowledgeProvider, SearchProvider } from "./search.ts";
import type { ModuleShares } from "./shares.ts";
import type { ToolDefinition } from "./tool.ts";
import type { ModuleVault } from "./vault.ts";
import type { ViewDefinition } from "./view.ts";

/** the same in every process, in an isolated host each call crosses RPC */
export interface ModuleCtx {
  readonly id: string;
  readonly slug: string;
  readonly version: string;
  readonly process: ProcessName;
  readonly logger: Logger;
  /** Kysely bound to the module's own Postgres role and schema `mod_<slug>`; the module names its table types */
  db<Database>(): Kysely<Database>;
  readonly tools: { register(tools: readonly ToolDefinition[]): void };
  /** `commit` is the only write, it goes to the module's own schema */
  readonly entities: {
    register<Schema extends z.ZodType, Database>(entity: EntityDefinition<Schema, Database>): void;
  };
  /** a proposal instead of a write, only the owner's "Save" calls `commit`, so it needs no permission */
  readonly drafts: {
    /** the payload is checked against the entity's schema; a module has at most ten open drafts */
    create(request: ModuleDraftRequest): Promise<ModuleDraftInfo>;
    get(userId: string, id: string): Promise<ModuleDraftInfo | null>;
    /** withdraws a draft nobody has decided on; false when there is none */
    discard(userId: string, id: string): Promise<boolean>;
  };
  /** Commands of the Telegram bot; core commands win a clash of names */
  readonly commands: { register(command: CommandDefinition): void };
  /** UI-schema views for chat, Telegram, MCP and slots; loaded and rendered by the core on request */
  readonly views: { register(views: readonly ViewDefinition[]): void };
  /** run by the core on cron or by the owner, one that `usesAi` needs `permissions.ai` */
  readonly automations: { register(automation: AutomationDefinition): void };
  /** search of the module's data, for Cmd+K, `/api/search` and the agent's `search` tool */
  readonly search: { register(provider: SearchProvider): void };
  /** kinds of records the owner may link to anything, the core keeps the links */
  readonly links: { register(kind: LinkableKind): void };
  /** records filed under a tag, for the knowledge base of the project with that tag */
  readonly knowledge: { register(provider: KnowledgeProvider): void };
  /** small values per owner that need no schema and no migration */
  readonly kv: {
    get(userId: string, key: string): Promise<JsonValue | null>;
    set(userId: string, key: string, value: JsonValue): Promise<void>;
    delete(userId: string, key: string): Promise<boolean>;
    /** keys that start with `prefix`, in order */
    list(userId: string, prefix?: string): Promise<string[]>;
  };
  /** a `secret` setting arrives decrypted only here */
  readonly config: {
    get(key: string): Promise<JsonValue | null>;
    all(): Promise<Record<string, JsonValue>>;
  };
  /** only the secrets declared in `permissions.secrets`, no browser ever sees them */
  readonly secrets: { get(name: string): Promise<string | null> };
  /** secrets the module writes itself, such as tokens of an account the owner linked */
  readonly vault: ModuleVault;
  /** chat files the module kept inside a tool run through `ToolRunContext.attachments` */
  readonly attachments: ModuleAttachments;
  /** what other accounts share with the user, and what the user may share; needs `shares` in the manifest */
  readonly shares: ModuleShares;
  /** the only way to react to other modules, `on` needs `permissions.events.subscribe` for a foreign type */
  readonly events: {
    /** the payload is checked before it leaves, raise the version when readers would notice a change */
    define<Schema extends z.ZodType<JsonObject>>(
      type: string,
      definition: { version: number; payload: Schema },
    ): DefinedEvent<z.input<Schema>>;
    emit(type: string, payload: JsonObject, options: { userId: string }): Promise<void>;
    on(type: string, handler: ModuleEventHandler): void;
  };
  /** `modules/<slug>.md` and `modules/<slug>/<name>.md`, other files need `permissions.memory.shared` */
  readonly memory: {
    read(userId: string, name?: string): Promise<string | null>;
    write(userId: string, content: string, name?: string): Promise<void>;
    append(userId: string, text: string, name?: string): Promise<void>;
    readonly shared: {
      read(userId: string, path: string): Promise<string | null>;
      write(userId: string, path: string, content: string): Promise<void>;
    };
  };
  /** Needs `permissions.notify`: an entry in the owner's notifications, which the core also sends to Telegram */
  readonly notify: {
    send(request: NotifyRequest): Promise<void>;
    /** holds non-urgent messages of other modules from Telegram, at most twelve hours, null lets them through */
    hold(userId: string, until: string | null): Promise<void>;
  };
  /** needs the module in `dependencies`, the function in its `exports` and `<id>/<function>` in `modules.call` */
  readonly modules: {
    call(
      moduleId: string,
      fn: string,
      args: unknown,
      options: { userId: string },
    ): Promise<unknown>;
    /** null when the module is not active or shows no such thing, needs no permission */
    link(ref: EntityRef): Promise<string | null>;
  };
  /** What the module offers other modules; the names are those of the manifest's `exports` */
  readonly exports: { register(handlers: Readonly<Record<string, ExportHandler>>): void };
  /** for an action the routes and tools of the module did not record themselves */
  readonly audit: {
    note(userId: string, action: string, details?: JsonObject): Promise<void>;
  };
  readonly ai: {
    /** needs `permissions.ai` with the role, the core calls the model and the module never sees a key */
    complete(request: AiCallRequest): Promise<AiCallAnswer>;
    /** Speech to text with the role `voice`, accounted and limited like `complete` */
    transcribe(request: AiTranscribeRequest): Promise<AiCallAnswer>;
    /** A picture put into words by the role `vision`, for a text the module goes on with */
    describeImage(request: AiDescribeRequest): Promise<AiCallAnswer>;
    /** One picture by the role `image`; the pictures of a day are shared with the assistant */
    generateImage(request: AiImageRequest): Promise<AiImageAnswer>;
    /** in an isolated host needs the owner's grant, a fixed address in `permissions.network`, hooks get no key */
    readonly providers: { register(definition: ProviderDefinition): void };
  };
  readonly http: {
    routes(routes: readonly HttpRoute[]): void;
    /** needs the host in `permissions.network`; made by the core, never to a private address (ADR-0067) */
    fetch(request: ModuleFetchRequest): Promise<ModuleFetchResponse>;
  };
  /** what the module adds to the owner's export, its tables are exported by the core without asking */
  readonly export: { register(provider: DataExportProvider): void };
  /** built without a model, so briefs work with AI off, `scheduled` says if the owner gets that edition */
  readonly brief: {
    register(provider: BriefProvider): void;
    scheduled(userId: string, edition: BriefEdition): Promise<boolean>;
  };
  /** only what is "hot", zero hides it, with `section` the number stands beside that sub-section only */
  readonly counter: { register(provider: CounterProvider, options?: { section: string }): void };
  /** plain declarations of what the hub may ask the owner about (ADR-0052) */
  readonly asks: {
    register(declarations: AskDeclarationsInput): void;
    expect(provider: ExpectationProvider): void;
  };
  /** in an isolated host the core asks for items over RPC and checks `permissions.calendar.read` itself */
  readonly calendar: {
    registerLayer(layer: CalendarLayer): void;
    events(request: {
      userId: string;
      from: string;
      to: string;
    }): Promise<readonly CalendarEventInfo[]>;
    /** needs `permissions.calendar.read` */
    calendars(userId: string): Promise<readonly ModuleCalendarInfo[]>;
    /** the gaps of at least `minutes` between busy events, within the hours of each day; `calendar.read` */
    freeSlots(request: {
      userId: string;
      from: string;
      to: string;
      minutes: number;
      /** `HH:mm`, 09:00 and 21:00 when left out */
      dayStart?: string | undefined;
      dayEnd?: string | undefined;
      limit?: number | undefined;
    }): Promise<readonly { start: string; end: string }[]>;
    /** needs `permissions.calendar.write`; every write is a line of the audit log */
    createEvent(userId: string, fields: ModuleEventFields): Promise<{ eventId: string }>;
    /** only an event this module created: any other one is "not found" */
    updateEvent(userId: string, eventId: string, patch: ModuleEventPatch): Promise<void>;
    deleteEvent(userId: string, eventId: string, target?: ModuleEventTarget): Promise<void>;
  };
  /** needs `permissions.scheduler`, the core keeps the timers so a restart loses nothing */
  readonly scheduler: {
    /** returns the first fire, ISO 8601 UTC */
    at(request: ScheduleRequest): Promise<string>;
    cancel(userId: string, key: string): Promise<boolean>;
    /** keys that were cancelled or never scheduled are absent */
    status(userId: string, keys: readonly string[]): Promise<Record<string, ScheduleState>>;
    /** `at` is ISO 8601 UTC, the same key moves the run, a hub down for over twelve hours skips it */
    run(request: { userId: string; key: string; automation: string; at: string }): Promise<void>;
    cancelRun(request: { userId: string; key: string; automation: string }): Promise<boolean>;
    /** counted the way the core fires them, at most 500, nothing is scheduled */
    occurrences(request: OccurrencesRequest): Promise<string[]>;
  };
  /** needs `permissions.artifacts` (a host also the owner's grant), a module reaches only its own artifacts */
  readonly artifacts: {
    create(input: ModuleArtifactInput): Promise<ModuleArtifact>;
    /** a new version of one of its own artifacts; the earlier ones stay */
    update(
      userId: string,
      id: string,
      change: {
        content: string | Uint8Array;
        title?: string | undefined;
        note?: string | undefined;
      },
    ): Promise<ModuleArtifact>;
    /** null when the artifact is not this module's or does not exist; `text` is null for a binary */
    get(userId: string, id: string): Promise<(ModuleArtifact & { text: string | null }) | null>;
    list(
      userId: string,
      filters?: { kind?: ArtifactKindName | undefined; limit?: number | undefined },
    ): Promise<ModuleArtifact[]>;
  };
}
