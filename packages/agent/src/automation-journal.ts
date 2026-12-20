import { type Database, redact, RequestContext, runAsSystem, runAsUser } from "@mosaic/core";
import { exhaustedLimit } from "./budget.ts";
import { automationTarget, exhaustedTarget, moduleTarget } from "./spending-limits.ts";

const MAX_ERROR = 2000;

export interface AutomationIdentity {
  userId: string;
  /** "core" or "mod:<slug>" */
  source: string;
  key: string;
  title: string;
  trigger: "schedule" | "manual";
}

export type SkipReason =
  | "missed"
  | "limit_day"
  | "limit_period"
  | "limit_shared"
  | "limit_module"
  | "limit_automation"
  | "ai_unavailable";

export type AutomationOutcome =
  | { status: "completed" }
  | { status: "failed"; error: string }
  | { status: "skipped"; reason: SkipReason };

/** An automation that did not start is in the journal too, with the reason */
export async function skipAutomation(
  prisma: Database,
  run: AutomationIdentity,
  reason: SkipReason,
): Promise<AutomationOutcome> {
  await runAsSystem(() =>
    prisma.automationRun.create({
      data: { ...run, status: "skipped", reason, finishedAt: new Date() },
    }),
  );
  return { status: "skipped", reason };
}

/** The limit that stops a run that calls a model: of the hub, then of its module, then its own */
async function stoppedBy(
  prisma: Database,
  run: AutomationIdentity,
  timeZone: string,
): Promise<SkipReason | null> {
  const hub = await exhaustedLimit(prisma, run.userId, timeZone);
  if (hub !== null) return hub === "day" ? "limit_day" : "limit_period";
  if (!run.source.startsWith("mod:")) return null;
  const slug = run.source.slice("mod:".length);
  if (await exhaustedTarget(prisma, run.userId, timeZone, moduleTarget(slug))) {
    return "limit_module";
  }
  const own = await exhaustedTarget(prisma, run.userId, timeZone, automationTarget(slug, run.key));
  return own === null ? null : "limit_automation";
}

/** the journal row exists before the work so logs carry its id, a failure is recorded, not thrown */
export async function journalAutomation(
  prisma: Database,
  run: AutomationIdentity & { usesAi: boolean; timeZone: string },
  work: () => Promise<unknown>,
): Promise<AutomationOutcome> {
  const { usesAi, timeZone, ...identity } = run;
  if (usesAi) {
    const reason = await stoppedBy(prisma, identity, timeZone);
    if (reason !== null) return skipAutomation(prisma, identity, reason);
  }
  const row = await runAsSystem(() =>
    prisma.automationRun.create({ data: { ...identity, startedAt: new Date() } }),
  );
  let error: string | undefined;
  try {
    await runAsUser(run.userId, { type: "system" }, async () => {
      RequestContext.bindRun(row.id);
      await work();
    });
  } catch (caught: unknown) {
    error = redact(caught instanceof Error ? caught.message : String(caught)).slice(0, MAX_ERROR);
  }
  await runAsSystem(() =>
    prisma.automationRun.update({
      where: { id: row.id },
      data: {
        status: error === undefined ? "completed" : "failed",
        error: error ?? null,
        finishedAt: new Date(),
      },
    }),
  );
  return error === undefined ? { status: "completed" } : { status: "failed", error };
}
