import { createHash } from "node:crypto";
import type { z } from "zod";
import type { WebCache } from "./ports.ts";

export const clamp = (value: number | undefined, fallback: number, max: number): number =>
  Math.min(Math.max(Math.trunc(value ?? fallback), 1), max);

export const digest = (value: unknown): string =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 32);

/** A cached value of the expected shape, null for a miss or anything else */
export async function recall<Schema extends z.ZodType>(
  cache: WebCache,
  key: string,
  schema: Schema,
): Promise<z.output<Schema> | null> {
  const raw = await cache.get(key);
  if (raw === null) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
