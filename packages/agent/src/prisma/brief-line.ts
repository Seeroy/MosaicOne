import type { AiRuntime } from "@mosaic/ai";
import { UsageMeter } from "@mosaic/ai";
import { type Database, runAsUser, type SecretBox } from "@mosaic/core";
import { BRIEF_TARGET, BRIEF_USAGE_SOURCE, exhaustedTarget } from "../spending-limits.ts";
import { type BriefLineInput, writeBriefLine } from "../summaries.ts";
import { aiUnavailableReason } from "./ai-state.ts";
import { optionalGateway } from "./models.ts";
import { loadExchangeRates, PrismaRoleStore, PrismaUsageSink } from "./ai-stores.ts";
import { hasRole } from "./shared-ai.ts";

export interface BriefLineDeps {
  prisma: Database;
  secrets: SecretBox;
  runtime: AiRuntime;
}

/** Whether a brief may ask a model right now: the AI is on, within its limits, and the `fast` role is set up */
export async function briefLinePossible(
  deps: Pick<BriefLineDeps, "prisma">,
  userId: string,
  timeZone: string,
): Promise<boolean> {
  if ((await aiUnavailableReason(deps.prisma, userId, timeZone)) !== null) return false;
  if ((await exhaustedTarget(deps.prisma, userId, timeZone, BRIEF_TARGET)) !== null) return false;
  return hasRole(deps.prisma, userId, "fast");
}

/** A sentence or two of the `fast` role over a composed brief; null when the role is gone meanwhile */
export function askBriefLine(
  deps: BriefLineDeps,
  userId: string,
  input: BriefLineInput,
  signal: AbortSignal,
): Promise<string | null> {
  return runAsUser(userId, { type: "system" }, async () => {
    const roles = new PrismaRoleStore(deps.prisma, deps.secrets);
    const fast = await optionalGateway(
      { prisma: deps.prisma, roles, runtime: deps.runtime },
      "fast",
    );
    if (!fast) return null;
    const sink = new PrismaUsageSink(deps.prisma, "fast", BRIEF_USAGE_SOURCE);
    const meter = new UsageMeter(sink, await loadExchangeRates(deps.prisma));
    const line = await writeBriefLine({ gateway: fast.gateway, meter }, input, signal);
    return line === "" ? null : line;
  });
}
