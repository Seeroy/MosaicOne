import {
  ASK_REF,
  type AskModules,
  composeTalk,
  EVENING_JOB,
  readAskSettings,
} from "@mosaic/agent/asks";
import { type Database, runAsUser } from "@mosaic/core";
import type { JobContext, JobResult } from "@mosaic/scheduler";
import { BRIEFS, type BriefSource, composeBrief } from "./brief.ts";

const evening = BRIEFS.find((brief) => brief.edition === "evening");

const rowOn = (prisma: Database, userId: string, key: string): Promise<boolean> =>
  prisma.scheduledFire
    .count({ where: { userId, source: "core", key, pausedAt: null } })
    .then((count) => count > 0);

/** Whether the evening talk speaks for the evening, so the brief must not send a message of its own */
export function talkIsOn(prisma: Database, userId: string): Promise<boolean> {
  return runAsUser(userId, { type: "system" }, async () => {
    const settings = await readAskSettings(prisma, userId);
    return settings.enabled && settings.evening && rowOn(prisma, userId, EVENING_JOB);
  });
}

export interface Evening {
  result: JobResult;
  /** the brief inside the message, to be journaled and given its line */
  brief: { included: boolean; result: JobResult };
}

/** with nothing to ask tonight the brief goes out as it is */
export async function composeEvening(
  prisma: Database,
  modules: AskModules & BriefSource,
  context: JobContext,
): Promise<Evening> {
  const nothing: Evening = { result: null, brief: { included: false, result: null } };
  if (!evening || !(await talkIsOn(prisma, context.userId))) return nothing;
  const included = await runAsUser(context.userId, { type: "system" }, () =>
    rowOn(prisma, context.userId, evening.key),
  );
  const brief = included ? await composeBrief(prisma, modules, evening, context) : null;
  const talk = await composeTalk(prisma, modules, {
    userId: context.userId,
    now: context.now,
    timeZone: context.timeZone,
    language: context.language,
    brief: brief?.body ?? null,
  });
  const result: JobResult = talk
    ? {
        id: talk.id,
        title: talk.title,
        body: talk.body,
        ref: { type: ASK_REF, id: talk.id },
        ...(brief?.actions !== undefined && { actions: brief.actions }),
      }
    : brief;
  return { result, brief: { included, result: brief } };
}
