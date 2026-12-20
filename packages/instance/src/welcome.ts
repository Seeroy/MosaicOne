import { type Database, readUserSetting, writeUserSetting } from "@mosaic/core";
import { z } from "zod";

/** the first run of a person; the installation is set up in its own wizard (spec 11.6) */
export const WELCOME_STEPS = ["hello", "look", "totp", "ownAi", "memory"] as const;

const StateSchema = z.object({
  step: z.number().int().min(0).default(0),
  completedAt: z.iso.datetime().nullable().default(null),
});

export type WelcomeState = z.output<typeof StateSchema>;

const KEY = "welcome";
const FALLBACK: WelcomeState = { step: 0, completedAt: null };

export async function readWelcome(prisma: Database, userId: string): Promise<WelcomeState> {
  const state = await readUserSetting(prisma, userId, KEY, StateSchema, FALLBACK);
  return state.completedAt === null ? state : { ...state, step: WELCOME_STEPS.length };
}

export async function saveWelcomeStep(
  prisma: Database,
  userId: string,
  step: number,
): Promise<void> {
  const current = await readWelcome(prisma, userId);
  await writeUserSetting(prisma, userId, KEY, {
    ...current,
    step: Math.min(Math.max(step, 0), WELCOME_STEPS.length),
  });
}

export async function completeWelcome(
  prisma: Database,
  userId: string,
  now: Date = new Date(),
): Promise<void> {
  const current = await readWelcome(prisma, userId);
  await writeUserSetting(prisma, userId, KEY, {
    step: WELCOME_STEPS.length,
    completedAt: current.completedAt ?? now.toISOString(),
  });
}
