import { journalAutomation, skipAutomation } from "@mosaic/agent";
import { type Database, recordAudit, runAsSystem } from "@mosaic/core";
import type { ModuleManager } from "@mosaic/module-runtime";
import {
  ensureUserJob,
  firstCronLocal,
  LATE_LIMIT_MS,
  parseCron,
  type SourceHandler,
} from "@mosaic/scheduler";

/** `source` of the schedule rows is `automation:<slug>` */
const automationSource = (slug: string): string => `automation:${slug}`;

export interface DueAutomation {
  slug: string;
  key: string;
  userId: string;
  /** its time passed while the hub was down: it is journalled as skipped, not run */
  missed: boolean;
}

/** a paused row or `defaultMode: "off"` stays paused until the owner turns it on in "Settings > Schedule > Automations" */
export async function syncAutomations(prisma: Database, modules: ModuleManager): Promise<void> {
  for (const automation of modules.automations()) {
    if (automation.cron === null) continue;
    const schedule = parseCron(automation.cron);
    await ensureUserJob(prisma, {
      source: automationSource(automation.slug),
      key: automation.key,
      title: (language) => (language === "en" ? automation.title.en : automation.title.ru),
      rrule: schedule.rrule,
      paused: automation.defaultMode === "off",
      skipHolidays: true,
      firstLocal: (timeZone, now) => firstCronLocal(schedule, timeZone, now),
    });
  }
}

/** runs inside the short fire transaction, so it only notes what is due and `runDue` does the work later */
export function collectDue(
  modules: ModuleManager,
  due: DueAutomation[],
): Record<string, SourceHandler> {
  const handlers: Record<string, SourceHandler> = {};
  for (const slug of new Set(modules.automations().map((automation) => automation.slug))) {
    handlers[automationSource(slug)] = async (_tx, fire) => {
      // a day that was missed long ago is not made up for: the next occurrence is already scheduled
      due.push({ slug, key: fire.key, userId: fire.userId, missed: fire.lateMs > LATE_LIMIT_MS });
    };
    // a single run the module asked for: the key of the row starts with the automation
    handlers[`run:${slug}`] = async (_tx, fire) => {
      const key = fire.key.slice(0, fire.key.indexOf(":"));
      due.push({ slug, key, userId: fire.userId, missed: fire.lateMs > LATE_LIMIT_MS });
    };
  }
  return handlers;
}

/** one after another; a failure goes to the audit log and does not stop the rest */
export async function runDue(
  prisma: Database,
  modules: ModuleManager,
  due: readonly DueAutomation[],
): Promise<void> {
  for (const item of due) {
    const user = await runAsSystem(() =>
      prisma.user.findUnique({
        where: { id: item.userId },
        select: { language: true, timezone: true, blockedAt: true },
      }),
    );
    if (!user || user.blockedAt) continue;
    const contribution = modules.contribution(item.slug);
    const info = contribution?.automations.find((candidate) => candidate.key === item.key);
    const identity = {
      userId: item.userId,
      source: `mod:${item.slug}`,
      key: item.key,
      title: (user.language === "en" ? info?.title.en : info?.title.ru) ?? item.key,
      trigger: "schedule" as const,
    };
    if (item.missed) {
      await skipAutomation(prisma, identity, "missed");
      continue;
    }
    const outcome = await journalAutomation(
      prisma,
      { ...identity, usesAi: info?.usesAi ?? false, timeZone: user.timezone },
      () =>
        modules.runAutomation(item.slug, item.key, {
          userId: item.userId,
          locale: user.language,
          timeZone: user.timezone,
          trigger: "schedule",
        }),
    );
    // nothing happened in a skipped run, so there is nothing to audit
    if (outcome.status === "skipped") continue;
    await recordAudit(prisma, {
      userId: item.userId,
      action: "automation.run",
      category: "automation",
      source: "automation",
      actor: "module",
      moduleId: contribution?.id,
      resourceType: "automation",
      resourceName: item.key,
      result: outcome.status === "completed" ? "success" : "failed",
      error: outcome.status === "failed" ? outcome.error : undefined,
    });
  }
}
