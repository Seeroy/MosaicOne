import type { z } from "zod";

/** What a button token keeps in Redis; the token alone is not a credential, it counts only for the owner it was made for */
export function ownedEntry<Entry extends { userId: string }>(
  raw: string | null,
  schema: z.ZodType<Entry>,
  userId: string,
): Entry | null {
  if (raw === null) return null;
  const kept = schema.safeParse(JSON.parse(raw));
  return kept.success && kept.data.userId === userId ? kept.data : null;
}
