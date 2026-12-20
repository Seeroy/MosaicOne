import type { Redis } from "ioredis";

const ARM_SECONDS = 5 * 60;
const armKey = (userId: string, id: string): string => `tg:arm:${userId}:${id}`;

// the server remembers the first press, so a forged second button deletes nothing (ADR-0064)

export async function armDeletion(
  redis: Redis,
  userId: string,
  id: string,
  shown: string,
): Promise<void> {
  await redis.set(armKey(userId, id), shown, "EX", ARM_SECONDS);
}

/** What the first press was made on, once; null when there was none or it ran out */
export const takeArm = (redis: Redis, userId: string, id: string): Promise<string | null> =>
  redis.getdel(armKey(userId, id));
