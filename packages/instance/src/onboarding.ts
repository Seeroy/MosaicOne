import type { Database } from "@mosaic/core";
import { z } from "zod";
import { readSetting, writeSetting } from "./settings.ts";

/** steps without a screen yet are left out (spec 11.6) */
export const ONBOARDING_STEPS = [
  "look",
  "security",
  "statistics",
  "ai",
  "modules",
  "import",
  "memory",
  "jobs",
] as const;

const StateSchema = z.object({
  /** index of the step the owner is on, kept on the server so a closed tab resumes there */
  step: z.number().int().min(0).default(0),
  completedAt: z.iso.datetime().nullable().default(null),
});

export type OnboardingState = z.output<typeof StateSchema>;

const KEY = "onboarding";
const FALLBACK: OnboardingState = { step: 0, completedAt: null };

export async function readOnboarding(prisma: Database): Promise<OnboardingState> {
  const state = await readSetting(prisma, KEY, StateSchema, FALLBACK);
  // a finished wizard stays finished when a later version adds a step to it
  return state.completedAt === null ? state : { ...state, step: ONBOARDING_STEPS.length };
}

export async function saveOnboardingStep(prisma: Database, step: number): Promise<OnboardingState> {
  const current = await readOnboarding(prisma);
  const next = { ...current, step: Math.min(Math.max(step, 0), ONBOARDING_STEPS.length) };
  await writeSetting(prisma, KEY, next);
  return next;
}

export async function completeOnboarding(
  prisma: Database,
  now: Date = new Date(),
): Promise<OnboardingState> {
  const current = await readOnboarding(prisma);
  const next = {
    ...current,
    step: ONBOARDING_STEPS.length,
    completedAt: current.completedAt ?? now.toISOString(),
  };
  await writeSetting(prisma, KEY, next);
  return next;
}

/** Starts the wizard over; the choices made in it stay where they were saved */
export async function resetOnboarding(prisma: Database): Promise<OnboardingState> {
  await writeSetting(prisma, KEY, FALLBACK);
  return FALLBACK;
}
