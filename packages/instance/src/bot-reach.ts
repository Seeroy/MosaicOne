import { addUserSetting, type Database, readUserSetting, removeUserSetting } from "@mosaic/core";
import { z } from "zod";

const KEY = "telegram.blocked";
const BlockedSchema = z.object({ since: z.iso.datetime() }).nullable();

/** Since when the user has the bot blocked, null while the bot can write to them */
export async function readBotBlocked(prisma: Database, userId: string): Promise<Date | null> {
  const kept = await readUserSetting(prisma, userId, KEY, BlockedSchema, null);
  return kept === null ? null : new Date(kept.since);
}

/** The api and the worker say what Telegram answered them; the first refusal keeps its time */
export async function noteBotReach(
  prisma: Database,
  userId: string,
  blocked: boolean,
): Promise<void> {
  if (!blocked) await removeUserSetting(prisma, userId, KEY);
  else await addUserSetting(prisma, userId, KEY, { since: new Date().toISOString() });
}
