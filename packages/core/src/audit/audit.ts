import { toJson } from "../db/json.ts";
import { Logger } from "@nestjs/common";
import { z } from "zod";
import type { Prisma } from "@mosaic/db";
import { runAsSystem } from "../context/request-context.ts";
import type { Database } from "../db/user-scope.ts";

export interface AuditChange {
  field: string;
  from?: unknown;
  to?: unknown;
  /** the value is not kept, only the fact that it changed */
  secret?: boolean;
}

export type AuditSource =
  | "web"
  | "miniapp"
  | "telegram"
  | "agent"
  | "automation"
  | "module"
  | "mcp"
  | "api"
  | "system";

export interface AuditEntry {
  userId: string;
  action: string;
  category: string;
  source: AuditSource;
  actor: "owner" | "agent" | "module" | "system" | "administrator";
  moduleId?: string | undefined;
  resourceType?: string | undefined;
  resourceId?: string | undefined;
  resourceName?: string | undefined;
  changes?: readonly AuditChange[] | undefined;
  details?: Prisma.InputJsonValue | undefined;
  result: "success" | "failed";
  error?: string | undefined;
  ip?: string | null | undefined;
  userAgent?: string | undefined;
  sessionId?: string | undefined;
  tokenId?: string | undefined;
  agentRunId?: string | undefined;
}

/** What a handler adds to the entry the interceptor writes for its route */
export interface AuditNote {
  /** the request turned out to do nothing, so a success of it is not worth a line */
  nothing?: boolean | undefined;
  /** replaces the label of the route */
  action?: string;
  /** a successful step of an action already logged for this resource within the hour adds no entry */
  once?: boolean;
  /** the module the action is about, for routes that are not under /m/:slug */
  moduleId?: string;
  resourceId?: string;
  resourceName?: string;
  changes?: readonly AuditChange[];
  details?: Prisma.InputJsonValue;
  /** the account an administrator acted on; its own journal shows the step too */
  target?: { userId: string; name?: string | null };
}

const MAX_VALUE = 500;
const logger = new Logger("Audit");

const SUBJECT_KEYS = ["title", "name", "text", "path"] as const;
const MAX_SUBJECT = 200;
const Fields = z.record(z.string(), z.unknown());

/** in the owner's words, so the log can be searched by it */
export function subjectOf(input: unknown): string | undefined {
  const fields = Fields.safeParse(input);
  if (!fields.success) return undefined;
  for (const key of SUBJECT_KEYS) {
    const value = fields.data[key];
    if (typeof value === "string" && value.trim() !== "") return value.trim().slice(0, MAX_SUBJECT);
  }
  return undefined;
}

const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function shorten(value: unknown): unknown {
  if (typeof value === "string" && value.length > MAX_VALUE)
    return `${value.slice(0, MAX_VALUE)}...`;
  if (typeof value === "object" && value !== null) {
    const text = JSON.stringify(value);
    if (text.length > MAX_VALUE) return `${text.slice(0, MAX_VALUE)}...`;
  }
  return value;
}

/** fields listed in `secrets` are recorded without values, so a key never lands in the log */
export function diffChanges(
  before: Readonly<Record<string, unknown>> | null,
  after: Readonly<Record<string, unknown>> | null,
  options: { secrets?: readonly string[] } = {},
): AuditChange[] {
  const secrets = new Set(options.secrets ?? []);
  const fields = [
    ...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]),
  ].toSorted();
  const changes: AuditChange[] = [];
  for (const field of fields) {
    const from = before?.[field];
    const to = after?.[field];
    if (sameValue(from, to)) continue;
    changes.push(
      secrets.has(field)
        ? { field, secret: true }
        : {
            field,
            ...(from !== undefined && { from: shorten(from) }),
            ...(to !== undefined && { to: shorten(to) }),
          },
    );
  }
  return changes;
}

/** a failure is swallowed: a broken log must not block the action */
export async function recordAudit(
  prisma: Pick<Database, "auditLog">,
  entry: AuditEntry,
): Promise<void> {
  try {
    await runAsSystem(() =>
      prisma.auditLog.create({
        data: {
          userId: entry.userId,
          action: entry.action,
          category: entry.category,
          source: entry.source,
          actor: entry.actor,
          moduleId: entry.moduleId ?? null,
          resourceType: entry.resourceType ?? null,
          resourceId: entry.resourceId ?? null,
          resourceName: entry.resourceName ?? null,
          changes: toJson(entry.changes ?? []),
          ...(entry.details !== undefined && { details: entry.details }),
          result: entry.result,
          error: entry.error ?? null,
          ip: entry.ip ?? null,
          userAgent: entry.userAgent?.slice(0, 300) ?? null,
          sessionId: entry.sessionId ?? null,
          tokenId: entry.tokenId ?? null,
          agentRunId: entry.agentRunId ?? null,
        },
      }),
    );
  } catch (error: unknown) {
    logger.error(
      `could not write ${entry.action}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export interface AdminAuditEntry {
  adminId: string;
  adminName?: string | null | undefined;
  action: string;
  category: string;
  targetUserId?: string | undefined;
  targetName?: string | null | undefined;
  resourceType?: string | undefined;
  resourceId?: string | undefined;
  resourceName?: string | undefined;
  changes?: readonly AuditChange[] | undefined;
  result: "success" | "failed";
  error?: string | undefined;
}

/** What an administrator did to the hub or to another account; the trail never holds content of anyone's data */
export async function recordAdminAudit(
  prisma: Pick<Database, "adminAuditLog">,
  entry: AdminAuditEntry,
): Promise<void> {
  try {
    await prisma.adminAuditLog.create({
      data: {
        adminId: entry.adminId,
        adminName: entry.adminName ?? null,
        action: entry.action,
        category: entry.category,
        targetUserId: entry.targetUserId ?? null,
        targetName: entry.targetName ?? null,
        resourceType: entry.resourceType ?? null,
        resourceId: entry.resourceId ?? null,
        resourceName: entry.resourceName ?? null,
        changes: toJson(entry.changes ?? []),
        result: entry.result,
        error: entry.error ?? null,
      },
    });
  } catch (error: unknown) {
    logger.error(
      `could not write ${entry.action}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

const ONCE_WINDOW_MS = 60 * 60 * 1000;
// steps arrive faster than the entry of the previous one is stored, so they are looked up in turn
let turn: Promise<void> = Promise.resolve();

async function writeUnlessThere(
  previous: Promise<void>,
  prisma: Database,
  entry: AuditEntry,
): Promise<void> {
  await previous;
  const earlier = await runAsSystem(() =>
    prisma.auditLog.findFirst({
      where: {
        userId: entry.userId,
        action: entry.action,
        resourceId: entry.resourceId ?? null,
        result: "success",
        createdAt: { gt: new Date(Date.now() - ONCE_WINDOW_MS) },
      },
      select: { id: true },
    }),
  ).catch(() => null);
  // a failed lookup writes the entry: one too many beats one missing
  if (!earlier) await recordAudit(prisma, entry);
}

export function recordAuditOnce(prisma: Database, entry: AuditEntry): Promise<void> {
  turn = writeUnlessThere(turn, prisma, entry);
  return turn;
}

export const AUDIT_RETENTION_BOUNDS = { min: 30, max: 3650 } as const;
const DEFAULT_RETENTION_DAYS = 365;
// stored apart so clearing the choice brings the server default back
const CHOSEN_KEY = "audit.retentionDays";
const DEFAULT_KEY = "audit.retentionDefaultDays";

const storedDays = async (prisma: Database, key: string): Promise<number | null> => {
  const row = await prisma.appSetting.findUnique({ where: { key } });
  return typeof row?.value === "number" ? row.value : null;
};

const storeDays = async (prisma: Database, key: string, days: number): Promise<void> => {
  await prisma.appSetting.upsert({
    where: { key },
    create: { key, value: days },
    update: { value: days },
  });
};

export interface AuditRetention {
  /** how long entries are kept */
  days: number;
  /** what the server is set to; in force while the owner has not chosen */
  defaultDays: number;
  chosen: boolean;
}

export async function auditRetention(prisma: Database): Promise<AuditRetention> {
  const [chosen, fallback] = await Promise.all([
    storedDays(prisma, CHOSEN_KEY),
    storedDays(prisma, DEFAULT_KEY),
  ]);
  const defaultDays = fallback ?? DEFAULT_RETENTION_DAYS;
  return { days: chosen ?? defaultDays, defaultDays, chosen: chosen !== null };
}

/** The owner's choice; null goes back to the default of the server */
export async function chooseAuditRetention(prisma: Database, days: number | null): Promise<void> {
  if (days === null) await prisma.appSetting.deleteMany({ where: { key: CHOSEN_KEY } });
  else await storeDays(prisma, CHOSEN_KEY, days);
}

/** The worker owns the environment variable and writes it down for the api to show */
export const rememberDefaultRetention = (prisma: Database, days: number): Promise<void> =>
  storeDays(prisma, DEFAULT_KEY, days);

/** returns how many entries were deleted */
export async function purgeAudit(
  prisma: Database,
  retentionDays: number,
  now: Date = new Date(),
): Promise<number> {
  const cutoff = new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
  const [result, adminResult] = await Promise.all([
    runAsSystem(() => prisma.auditLog.deleteMany({ where: { createdAt: { lt: cutoff } } })),
    prisma.adminAuditLog.deleteMany({ where: { createdAt: { lt: cutoff } } }),
  ]);
  return result.count + adminResult.count;
}
