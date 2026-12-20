import type { Database } from "@mosaic/core";
import { z } from "zod";
import { readSetting, writeSetting } from "./settings.ts";

/** accounts come only by invitation, there is no open registration (ADR-0076) */
export const REGISTRATION_MODES = ["closed", "invite"] as const;
export type RegistrationMode = (typeof REGISTRATION_MODES)[number];

const RegistrationSchema = z.object({ mode: z.enum(REGISTRATION_MODES) });
const KEY = "registration";

export async function readRegistrationMode(prisma: Database): Promise<RegistrationMode> {
  const stored = await readSetting(prisma, KEY, RegistrationSchema, { mode: "closed" });
  return stored.mode;
}

export const writeRegistrationMode = (prisma: Database, mode: RegistrationMode): Promise<void> =>
  writeSetting(prisma, KEY, { mode });
