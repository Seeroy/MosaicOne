import type { Database } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import { z } from "zod";

/** The value of one key, parsed; a missing or malformed value is the fallback, never an error */
export async function readSetting<S extends z.ZodType>(
  prisma: Database,
  key: string,
  schema: S,
  fallback: z.output<S>,
): Promise<z.output<S>> {
  const row = await prisma.appSetting.findUnique({ where: { key } });
  const parsed = schema.safeParse(row?.value);
  return parsed.success ? parsed.data : fallback;
}

export async function writeSetting(
  prisma: Database,
  key: string,
  value: Prisma.InputJsonValue,
): Promise<void> {
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}
