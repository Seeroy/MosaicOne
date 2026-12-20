import { Prisma } from "@mosaic/db";
import type { z } from "zod";
import { runAsSystem } from "../context/request-context.ts";
import type { Database } from "./user-scope.ts";

// the callers are workers and services alike, so the owner of a value is always named, never taken from the context

const keyOf = (userId: string, key: string) => ({ userId_key: { userId, key } });

/** The value of one key of one user, parsed; a missing or malformed value is the fallback */
export async function readUserSetting<S extends z.ZodType>(
  prisma: Database,
  userId: string,
  key: string,
  schema: S,
  fallback: z.output<S>,
): Promise<z.output<S>> {
  const row = await runAsSystem(() => prisma.userSetting.findUnique({ where: keyOf(userId, key) }));
  const parsed = schema.safeParse(row?.value);
  return parsed.success ? parsed.data : fallback;
}

export async function writeUserSetting(
  prisma: Database,
  userId: string,
  key: string,
  value: Prisma.InputJsonValue,
): Promise<void> {
  await runAsSystem(() =>
    prisma.userSetting.upsert({
      where: keyOf(userId, key),
      create: { userId, key, value },
      update: { value },
    }),
  );
}

/** Keeps the value that is already there */
export async function addUserSetting(
  prisma: Database,
  userId: string,
  key: string,
  value: Prisma.InputJsonValue,
): Promise<void> {
  await runAsSystem(() =>
    prisma.userSetting.createMany({ data: [{ userId, key, value }], skipDuplicates: true }),
  );
}

export async function removeUserSetting(
  prisma: Database,
  userId: string,
  key: string,
): Promise<void> {
  await runAsSystem(() => prisma.userSetting.deleteMany({ where: { userId, key } }));
}
