import type { Database } from "@mosaic/core";
import { askHistory, createAsk, notifyAsk } from "./store.ts";
import { askTexts } from "./texts.ts";
import type { AskSettings } from "./types.ts";

// Hints about what the hub can do and the owner does not use yet: rare, each once, with a link to a screen

const DAY_MS = 24 * 60 * 60 * 1000;
const BETWEEN_HINTS_MS = 7 * DAY_MS;
const NEWCOMER_MS = 2 * DAY_MS;
const LIFETIME_MS = 3 * DAY_MS;

interface Hint {
  id: "schedule" | "memory" | "quiet" | "home";
  path: string;
  unused(prisma: Database, userId: string): Promise<boolean>;
}

const HINTS: readonly Hint[] = [
  {
    id: "schedule",
    path: "/settings/jobs",
    unused: async (prisma, userId) => (await prisma.job.count({ where: { userId } })) === 0,
  },
  {
    id: "memory",
    path: "/memory",
    unused: async (prisma, userId) =>
      (await prisma.artifact.count({ where: { userId, memoryPath: { not: null } } })) === 0,
  },
  {
    id: "quiet",
    path: "/settings/notifications",
    unused: async (prisma, userId) =>
      (await prisma.notificationSetting.count({ where: { userId, quietEnabled: true } })) === 0,
  },
  {
    id: "home",
    path: "/",
    unused: async (prisma, userId) => (await prisma.homeSetting.count({ where: { userId } })) === 0,
  },
];

export const hintKey = (id: string): string => `hint.${id}`;

/** One hint if its time has come; returns whether it was given */
export async function maybeHint(
  prisma: Database,
  userId: string,
  language: string,
  settings: AskSettings,
  now: Date,
): Promise<boolean> {
  if (!settings.hints) return false;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } });
  // the tour of the first days is enough for them
  if (!user || now.getTime() - user.createdAt.getTime() < NEWCOMER_MS) return false;
  const [last] = await askHistory(prisma, userId, { kinds: ["hint"] });
  if (last && now.getTime() - last.createdAt.getTime() < BETWEEN_HINTS_MS) return false;
  const told = new Set(
    (
      await prisma.agentAsk.findMany({ where: { userId, kind: "hint" }, select: { key: true } })
    ).map((row) => row.key),
  );
  for (const hint of HINTS) {
    const key = hintKey(hint.id);
    if (told.has(key) || settings.mutedKeys.includes(key)) continue;
    if (!(await hint.unused(prisma, userId))) continue;
    const { title, body } = askTexts(language).hints[hint.id];
    const expiresAt = new Date(now.getTime() + LIFETIME_MS);
    const payload = { kind: "hint" as const, path: hint.path };
    const id = await createAsk(prisma, {
      userId,
      kind: "hint",
      key,
      title,
      body,
      payload,
      expiresAt,
    });
    await notifyAsk(prisma, { id, userId, title, body }, null);
    return true;
  }
  return false;
}
