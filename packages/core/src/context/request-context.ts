import { AsyncLocalStorage } from "node:async_hooks";
import type { Actor } from "@mosaic/events";
import type { AuditNote } from "../audit/audit.ts";

export interface RequestContextStore {
  requestId: string;
  actor: Actor | null;
  /** the only source of the owner id: never taken from a body, a tool argument or callback_data */
  userId?: string;
  /** the user of a signed-in request is the administrator; absent reads as no */
  administrator?: boolean;
  /** the session behind a browser request; absent for tokens and jobs */
  sessionId?: string;
  /** the API token behind the request, when it did not come from a browser session */
  tokenId?: string;
  /** module slugs the token behind the request is limited to; empty or absent is all */
  tokenModules?: readonly string[];
  /** modules that do nothing for this user: not given to the account or switched off by it */
  hiddenModules?: ReadonlySet<string>;
  /** the sections the token behind the request may read; absent for a browser session and jobs */
  tokenSections?: readonly string[];
  /** the agent or automation run the code works for; every log record carries it */
  runId?: string;
  /** how the request arrived, when it is not the web app: a token, the bot or the Mini App */
  channel?: "mcp" | "api" | "telegram" | "miniapp";
  /** client address after the trusted proxies */
  ip?: string | null;
  /** set by runAsSystem: queries may cross users, use only for jobs and resolvers */
  system?: boolean;
  /** inside runAsSystem: whose work it was; only the log reads it, no query is scoped by it */
  onBehalfOf?: string;
  /** what handlers add to the audit entry of the current request */
  audit?: AuditNote;
}

const storage = new AsyncLocalStorage<RequestContextStore>();

export const RequestContext = {
  run<T>(store: RequestContextStore, fn: () => T): T {
    return storage.run(store, fn);
  },
  current(): RequestContextStore | undefined {
    return storage.getStore();
  },
  actor(): Actor {
    return storage.getStore()?.actor ?? { type: "system" };
  },
  requestId(): string | undefined {
    return storage.getStore()?.requestId;
  },
  /** refused: a module hidden from the account, and one outside the limit of its token */
  seesModule(slug: string): boolean {
    const store = storage.getStore();
    const limited = store?.tokenModules ?? [];
    if (store?.hiddenModules?.has(slug)) return false;
    return limited.length === 0 || limited.includes(slug);
  },
  /** false only for a module hidden from the user in context; a system context hides nothing */
  hasModule(slug: string): boolean {
    return storage.getStore()?.hiddenModules?.has(slug) !== true;
  },
  hideModules(slugs: ReadonlySet<string>): void {
    const store = storage.getStore();
    if (store) store.hiddenModules = slugs;
  },
  /** Whether the caller may read a section of the core: only a token is ever refused */
  seesSection(section: string): boolean {
    const store = storage.getStore();
    return store?.tokenId === undefined || (store.tokenSections ?? []).includes(section);
  },
  runId(): string | undefined {
    return storage.getStore()?.runId;
  },
  /** call it inside the context made for that run */
  bindRun(runId: string): void {
    const store = storage.getStore();
    if (store) store.runId = runId;
  },
  sessionId(): string {
    const sessionId = storage.getStore()?.sessionId;
    if (!sessionId) throw new Error("No session in the request context");
    return sessionId;
  },
  /** Adds to the audit entry written for the current request: the diff, the name of the thing, details */
  auditNote(note: AuditNote): void {
    const store = storage.getStore();
    if (store) store.audit = { ...store.audit, ...note };
  },
  userId(): string {
    const userId = storage.getStore()?.userId;
    if (!userId) throw new Error("No user in the request context");
    return userId;
  },
};

/** awaits inside: Prisma queries run on `then` and would otherwise leave the context */
export function runAsSystem<T>(fn: () => T | PromiseLike<T>): Promise<T> {
  const parent = storage.getStore();
  const subject = parent?.userId ?? parent?.onBehalfOf;
  const store: RequestContextStore = {
    requestId: parent?.requestId ?? crypto.randomUUID(),
    actor: { type: "system" },
    system: true,
    ...(subject !== undefined && { onBehalfOf: subject }),
  };
  return storage.run(store, async () => await fn());
}

/** Runs a job on behalf of the owner, e.g. a subscriber handling that user's event */
export function runAsUser<T>(
  userId: string,
  actor: Actor,
  fn: () => T | PromiseLike<T>,
): Promise<T> {
  const parent = storage.getStore();
  const hidden = parent?.userId === userId ? parent.hiddenModules : undefined;
  const store: RequestContextStore = {
    requestId: crypto.randomUUID(),
    actor,
    userId,
    ...(hidden && { hiddenModules: hidden }),
  };
  return storage.run(store, async () => await fn());
}
