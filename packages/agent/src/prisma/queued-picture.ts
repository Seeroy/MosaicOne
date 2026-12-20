import {
  addUsageTotals,
  AiErrors,
  type AiRuntime,
  buildChain,
  chainConfigs,
  UsageMeter,
  type UsageTotals,
  UsageTotalsSchema,
} from "@mosaic/ai";
import type { ArtifactService } from "@mosaic/artifacts";
import {
  AppError,
  type Database,
  redact,
  RequestContext,
  requireRight,
  type SecretBox,
  toJson,
} from "@mosaic/core";
import type { Redis } from "ioredis";
import { z } from "zod";
import { AgentErrors } from "../errors.ts";
import { LongOperation } from "../long-operation.ts";
import { PictureInputSchema, pictureName, startPicture } from "../media-tools.ts";
import type { ToolCallRecord } from "../ports.ts";
import { createRedisReservations, type Reservations } from "../redis/reservations.ts";
import { followBackground } from "../run-background.ts";
import { stillWorking } from "../still-working.ts";
import { readAiDisabled } from "./ai-state.ts";
import { loadExchangeRates, PrismaRoleStore, PrismaUsageSink } from "./ai-stores.ts";
import { PrismaConversations } from "./conversation-stores.ts";
import { PrismaImages, reservePicture } from "./media.ts";
import { tellTelegramLater } from "./run-deps.ts";
import { PrismaToolCalls } from "./tool-calls.ts";
import { hasRole } from "./shared-ai.ts";

// A picture the owner confirmed in a card: the api queues it, the worker draws it

export const PICTURE_QUEUE_NAME = "tool.picture";

export const PictureJobSchema = z.object({
  userId: z.uuid(),
  toolCallId: z.uuid(),
  /** the `ai_usage.source` of the drawing */
  usageSource: z.string(),
  /** the chat that is told how it ended */
  reportTo: z.uuid(),
  /** confirmed with a button of the bot, so the bot reports the outcome too */
  fromTelegram: z.boolean(),
});

export type PictureJob = z.output<typeof PictureJobSchema>;

/** Throws why a picture cannot be drawn now, so its card keeps waiting */
export async function admitPicture(
  prisma: Database,
  reservations: Reservations,
  timeZone: string,
): Promise<void> {
  if (await readAiDisabled(prisma, RequestContext.userId()))
    throw new AppError(AiErrors.AI_DISABLED);
  await requireRight(prisma, RequestContext.userId(), "imageGeneration");
  if (!(await hasRole(prisma, RequestContext.userId(), "image")))
    throw new AppError(AiErrors.AI_NOT_CONFIGURED, { params: { role: "image" } });
  const room = await reservePicture(prisma, reservations, timeZone);
  if (!room.ok) throw pictureLimit(room.limit);
  await room.release();
}

const pictureLimit = (limit: number): AppError =>
  new AppError(AgentErrors.AI_IMAGE_LIMIT_SPENT, { params: { limit: String(limit) } });

export interface QueuedPictureDeps {
  prisma: Database;
  redis: Redis;
  secrets: SecretBox;
  runtime: AiRuntime;
  artifacts: ArtifactService;
  /** the words of a failure from the catalog of error codes */
  explain(error: unknown, locale: string): string;
  log?: ((message: string) => void) | undefined;
}

async function addToRun(prisma: Database, runId: string, spent: UsageTotals): Promise<void> {
  const run = await prisma.agentRun.findUniqueOrThrow({
    where: { id: runId },
    select: { usage: true },
  });
  const before = UsageTotalsSchema.safeParse(run.usage);
  const usage = before.success ? addUsageTotals(before.data, spent) : spent;
  await prisma.agentRun.update({ where: { id: runId }, data: { usage: toJson(usage) } });
}

/** Draws inside `runAsUser`; `interrupted` is a job that a stopped worker left half done */
export async function drawQueuedPicture(
  deps: QueuedPictureDeps,
  job: PictureJob,
  { interrupted }: { interrupted: boolean },
): Promise<ToolCallRecord | null> {
  const { prisma } = deps;
  const toolCalls = new PrismaToolCalls(prisma);
  const record = await toolCalls.get(job.toolCallId);
  // decided anew, undone or already reported: nothing is drawn twice
  if (!record || !stillWorking(record.status, record.output)) return null;
  const run = await prisma.agentRun.findUniqueOrThrow({
    where: { id: record.runId },
    select: {
      conversationId: true,
      triggerMessageId: true,
      user: { select: { language: true, timezone: true } },
    },
  });
  const { language, timezone } = run.user;
  const input = PictureInputSchema.parse(record.input);
  const roles = new PrismaRoleStore(prisma, deps.secrets);
  const meter = new UsageMeter(
    new PrismaUsageSink(prisma, "image", job.usageSource),
    await loadExchangeRates(prisma),
  );
  const secrets: string[] = [];

  const draw = async (): Promise<unknown> => {
    // a second attempt could pay for the same picture twice, so the owner asks again
    if (interrupted) throw new AppError(AgentErrors.AGENT_RUN_INTERRUPTED);
    if (await readAiDisabled(prisma, job.userId)) throw new AppError(AiErrors.AI_DISABLED);
    const chain = buildChain(await chainConfigs(roles, "image"), deps.runtime);
    secrets.push(...chain.map((role) => role.connection.apiKey));
    const images = new PrismaImages(
      {
        prisma,
        roles,
        runtime: deps.runtime,
        meterOf: () => meter,
        reservations: createRedisReservations(deps.redis),
        runId: record.runId,
        conversationId: run.conversationId,
        timeZone: timezone,
      },
      deps.artifacts,
    );
    const started = await startPicture(images, input);
    if (started instanceof LongOperation) return started.done;
    throw pictureLimit(started.limit);
  };

  await followBackground(
    {
      toolCalls,
      conversations: new PrismaConversations(prisma),
      runs: {
        saveUsage: async (runId) => {
          if (meter.used) await addToRun(prisma, runId, meter.totals);
        },
      },
      meter,
      secrets,
      explain: (error) => redact(deps.explain(error, language)),
      lateResult: (result) =>
        tellTelegramLater(prisma, RequestContext.userId(), record.runId, result, job.fromTelegram),
      log: deps.log,
    },
    {
      runId: record.runId,
      conversationId: job.reportTo,
      // the message of a task's hidden conversation places nothing in the chat that is told
      ...(job.reportTo === run.conversationId && { triggerMessageId: run.triggerMessageId }),
      context: { locale: language },
    },
    {
      toolCallId: record.id,
      name: record.name,
      reversible: record.reversible,
      operation: new LongOperation(pictureName(input), draw()),
    },
  );
  return record;
}
