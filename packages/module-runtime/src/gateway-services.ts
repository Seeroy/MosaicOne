import type { ModuleAi } from "@mosaic/agent/module-ai";
import type { LiveShare, LiveShareFilter } from "@mosaic/core";
import type {
  BriefEdition,
  CalendarEventInfo,
  EntityRef,
  JsonObject,
  JsonValue,
  ModuleCalendarInfo,
  NotifyRequest,
} from "@mosaic/sdk";
import type { AttachmentsSink } from "./attachments/attachments-sink.ts";
import type { ArtifactsSink, SchedulerSink } from "./ctx/options.ts";
import type { DraftsSink } from "./drafts.ts";
import type { ModuleGrants, ModuleRef } from "./grants.ts";
import type { OutboundTransport } from "./outbound.ts";
import type { OwnerGrantReader } from "./owner-grants.ts";
import type { VaultSink } from "./vault/vault-sink.ts";

interface FreeQuery {
  from: Date;
  to: Date;
  minutes: number;
  dayStart: string;
  dayEnd: string;
  limit: number;
}

/** what the core does behind `ctx` */
export interface CoreServices {
  kv: {
    get(slug: string, userId: string, key: string): Promise<JsonValue | null>;
    set(slug: string, userId: string, key: string, value: JsonValue): Promise<void>;
    delete(slug: string, userId: string, key: string): Promise<boolean>;
    list(slug: string, userId: string, prefix: string): Promise<string[]>;
  };
  /** the saved values, of the installation and of one user; defaults and secrets are the gateway's business */
  settings: {
    stored(slug: string): Promise<Record<string, JsonValue>>;
    personal(slug: string, userId: string): Promise<Record<string, JsonValue>>;
  };
  secrets: {
    get(slug: string, name: string): Promise<string | null>;
    personal(slug: string, userId: string, name: string): Promise<string | null>;
  };
  /** what `ctx.vault` keeps */
  vault?: VaultSink | undefined;
  events: {
    emit(
      slug: string,
      event: { userId: string; type: string; version: number; payload: JsonObject },
    ): Promise<void>;
  };
  memory: {
    read(userId: string, path: string): Promise<string | null>;
    write(userId: string, path: string, content: string, source: string): Promise<void>;
  };
  notify: {
    send(slug: string, request: NotifyRequest): Promise<void>;
    hold(slug: string, userId: string, until: Date | null): Promise<void>;
  };
  brief: { scheduled(userId: string, edition: BriefEdition): Promise<boolean> };
  drafts: DraftsSink;
  /** the grants that open something to a user right now (ADR-0079) */
  shares: {
    live(userId: string, filter: LiveShareFilter): Promise<LiveShare[]>;
    /** the owner let go of one thing, or it is gone: its grants end and both sides are told */
    end(
      ownerId: string,
      thing: { space: string; kind: string; resourceId: string },
    ): Promise<number>;
    /** counts one write into what a grant opened against its rate, refused past it */
    takeWrite(grantId: string): Promise<void>;
    /** after an editor's write: tells an owner who asked to hear of changes, gathered by the hour */
    changed(grantId: string, recipientId: string): Promise<void>;
    /** an event of the module in the name of the owner of shared data, with the editor as its actor */
    emit(
      slug: string,
      event: {
        ownerId: string;
        actorId: string;
        type: string;
        version: number;
        payload: JsonObject;
      },
    ): Promise<void>;
  };
  /** how `ctx.http.fetch` leaves the hub */
  outbound: OutboundTransport;
  /** refuses a request of `ctx.http.fetch` the account of the call may not make now; no user, no account */
  admitOutbound(
    module: { slug: string; readsWeb: boolean },
    userId: string | undefined,
  ): Promise<void>;
  calendar: {
    events(userId: string, from: Date, to: Date): Promise<CalendarEventInfo[]>;
    calendars(userId: string): Promise<ModuleCalendarInfo[]>;
    freeSlots(userId: string, query: FreeQuery): Promise<Array<{ start: string; end: string }>>;
    /** the fields are checked by the calendar's own schema, which the core holds */
    create(module: ModuleRef, userId: string, event: unknown): Promise<{ eventId: string }>;
    update(module: ModuleRef, userId: string, eventId: string, patch: unknown): Promise<void>;
    delete(module: ModuleRef, userId: string, eventId: string, target: unknown): Promise<void>;
  };
  audit: {
    note(
      slug: string,
      moduleId: string,
      entry: { userId: string; action: string; details?: JsonObject | undefined },
    ): Promise<void>;
    /** a line for what an isolated module did with a right the owner gave it, refusals included */
    access(module: ModuleRef, entry: ModuleAccess): Promise<void>;
  };
  /** `ctx.logger`: the record goes to the log of the core with the module's name on it */
  log: { write(slug: string, entry: LogEntry): void };
}

export interface ModuleAccess {
  userId: string;
  /** `artifacts.create`; the line reads `module.<slug>.<action>` */
  action: string;
  resourceType?: string | undefined;
  resourceId?: string | undefined;
  resourceName?: string | undefined;
  details?: JsonObject | undefined;
  /** why it was refused or failed; absent for a call that went through */
  error?: string | undefined;
}

interface LogEntry {
  level: "info" | "warn" | "error";
  message: string;
  fields?: JsonObject | undefined;
}

/** the caller's side is already checked */
export interface ModuleCaller {
  call(request: {
    caller: ModuleGrants;
    moduleId: string;
    fn: string;
    args: unknown;
    userId: string;
  }): Promise<unknown>;
  /** the in-app path of the screen that shows a thing, null when no active module shows it */
  link(ref: EntityRef): string | null;
}

export interface GatewayServices extends CoreServices {
  schedules?: SchedulerSink | undefined;
  modules?: ModuleCaller | undefined;
  /** what `ctx.ai.complete` does; absent means this process cannot ask a model for modules */
  ai?: ModuleAi | undefined;
  /** the library behind `ctx.artifacts` of an isolated host */
  artifacts?: ArtifactsSink | undefined;
  /** what the owner allowed this isolated module by hand; without it nothing that needs a grant passes */
  ownerGrants?: OwnerGrantReader | undefined;
  /** the chat files behind `ctx.attachments` */
  attachments?: AttachmentsSink | undefined;
  /** the module runs in the processes of the core, built in or trusted, and needs no grants */
  insideHub?: boolean | undefined;
}
