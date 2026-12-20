import { type Database, toJson } from "@mosaic/core";
import { isSilent, type Past } from "./policy.ts";
import {
  ASK_REF,
  type AskKind,
  type AskPayload,
  type AskSettings,
  DEFAULT_ASK_SETTINGS,
} from "./types.ts";

// The reads and writes of the questions; callers are in the context of the owner

const HISTORY = 12;

export async function readAskSettings(prisma: Database, userId: string): Promise<AskSettings> {
  const row = await prisma.askSetting.findFirst({
    where: { userId },
    omit: { userId: true, updatedAt: true },
  });
  return row ?? { ...DEFAULT_ASK_SETTINGS, mutedModules: [], mutedKeys: [] };
}

export async function writeAskSettings(
  prisma: Database,
  userId: string,
  settings: AskSettings,
): Promise<void> {
  await prisma.askSetting.upsert({
    where: { userId },
    create: { userId, ...settings },
    update: settings,
  });
}

/** Newest first: what became of the last questions of a key, or of some kinds */
export function askHistory(
  prisma: Database,
  userId: string,
  where: { key: string } | { kinds: AskKind[] },
): Promise<Past[]> {
  return prisma.agentAsk.findMany({
    where: { userId, ...("key" in where ? { key: where.key } : { kind: { in: where.kinds } }) },
    orderBy: { createdAt: "desc" },
    take: HISTORY,
    select: { status: true, createdAt: true, expiresAt: true },
  });
}

export async function silentNow(
  prisma: Database,
  userId: string,
  timeZone: string,
  now: Date,
): Promise<boolean> {
  const [setting, holds] = await Promise.all([
    prisma.notificationSetting.findFirst({ where: { userId } }),
    prisma.notificationHold.count({ where: { userId, until: { gt: now } } }),
  ]);
  return isSilent(setting, holds > 0, timeZone, now);
}

export interface NewAsk {
  id?: string | undefined;
  userId: string;
  kind: AskKind;
  key: string;
  moduleSlug?: string | undefined;
  title: string;
  body?: string | undefined;
  payload: AskPayload;
  expiresAt: Date;
}

export async function createAsk(prisma: Database, ask: NewAsk): Promise<string> {
  const row = await prisma.agentAsk.create({
    data: {
      ...(ask.id !== undefined && { id: ask.id }),
      userId: ask.userId,
      kind: ask.kind,
      key: ask.key,
      moduleSlug: ask.moduleSlug ?? null,
      title: ask.title,
      body: ask.body ?? "",
      payload: toJson(ask.payload),
      expiresAt: ask.expiresAt,
    },
    select: { id: true },
  });
  return row.id;
}

/** The notification of a question has its id, so an answer given anywhere can take it back before it is sent */
export async function notifyAsk(
  prisma: Database,
  ask: { id: string; userId: string; title: string; body: string },
  deliverAfter: Date | null,
): Promise<void> {
  const data = {
    title: ask.title,
    body: ask.body,
    ref: { type: ASK_REF, id: ask.id },
    deliverAfter,
  };
  await prisma.notification.upsert({
    where: { id: ask.id },
    create: { id: ask.id, userId: ask.userId, source: "core", ...data },
    // sent anew: what it says has changed
    update: { ...data, createdAt: new Date(), deliveredAt: null, attempts: 0, readAt: null },
  });
}

/** A question answered or dropped leaves nothing to send and nothing unread */
export async function settleNotification(prisma: Database, askId: string): Promise<void> {
  const now = new Date();
  await prisma.notification.updateMany({
    where: { id: askId, deliveredAt: null },
    data: { deliveredAt: now },
  });
  await prisma.notification.updateMany({
    where: { id: askId, readAt: null },
    data: { readAt: now },
  });
}
