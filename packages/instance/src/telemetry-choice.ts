import type { Database } from "@mosaic/core";
import { z } from "zod";
import { readSetting, writeSetting } from "./settings.ts";

// What leaves the hub is fixed by spec 11.8 and ADR-0021: facts about the installation, never content

const ChoiceSchema = z.object({
  /** null until the owner picks in the wizard: nothing is collected or sent before that */
  choice: z.enum(["send", "off"]).nullable().default(null),
  lastSentAt: z.iso.datetime().nullable().default(null),
});

export type TelemetryChoice = z.output<typeof ChoiceSchema>;

const KEY = "telemetry";
const THEME_KEY = "interface-theme";

export const ThemeSchema = z.enum(["dark", "light"]);
export type Theme = z.output<typeof ThemeSchema>;
const FALLBACK: TelemetryChoice = { choice: null, lastSentAt: null };

/** `MOSAIC_TELEMETRY=off` switches the collector off for good and locks the switch in the UI */
export const telemetryLocked = (env: Record<string, string | undefined>): boolean =>
  env["MOSAIC_TELEMETRY"]?.toLowerCase() === "off";

export const readTelemetry = (prisma: Database): Promise<TelemetryChoice> =>
  readSetting(prisma, KEY, ChoiceSchema, FALLBACK);

export async function chooseTelemetry(prisma: Database, send: boolean): Promise<TelemetryChoice> {
  const current = await readTelemetry(prisma);
  const next: TelemetryChoice = { ...current, choice: send ? "send" : "off" };
  await writeSetting(prisma, KEY, next);
  if (!send) await prisma.appSetting.deleteMany({ where: { key: THEME_KEY } });
  return next;
}

export async function markSent(prisma: Database, now: Date = new Date()): Promise<void> {
  const current = await readTelemetry(prisma);
  await writeSetting(prisma, KEY, { ...current, lastSentAt: now.toISOString() });
}

/** on only after an explicit "send" and when the environment allows it */
export const telemetryEnabled = (
  state: TelemetryChoice,
  env: Record<string, string | undefined>,
): boolean => state.choice === "send" && !telemetryLocked(env);

export const readTheme = (prisma: Database): Promise<Theme | null> =>
  readSetting(prisma, THEME_KEY, ThemeSchema.nullable(), null);

/** The theme is chosen in the browser; it is kept only for the report, so only with the consent to send one */
export async function saveTheme(
  prisma: Database,
  theme: Theme,
  environment: Record<string, string | undefined>,
): Promise<void> {
  if (!telemetryEnabled(await readTelemetry(prisma), environment)) return;
  await writeSetting(prisma, THEME_KEY, theme);
}
