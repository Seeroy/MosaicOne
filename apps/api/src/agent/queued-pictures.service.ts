import type { QueuedCalls } from "@mosaic/agent";
import { admitPicture, PICTURE_QUEUE_NAME, type PictureJob } from "@mosaic/agent/queued-picture";
import { createRedisReservations } from "@mosaic/agent/reservations";
import { type Database, InjectPrisma, InjectRedis, RequestContext } from "@mosaic/core";
import { usageSourceOf } from "@mosaic/jobs";
import { Inject, Injectable } from "@nestjs/common";
import type { Queue } from "bullmq";
import type { Redis } from "ioredis";
import { PICTURE_QUEUE } from "./agent.tokens.ts";

/** a confirmed picture is drawn by the worker: it takes longer than a request may (AGENTS.md rule 6) */
@Injectable()
export class QueuedPictures {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    @Inject(PICTURE_QUEUE) private readonly queue: Queue,
  ) {}

  calls(fromTelegram: boolean): QueuedCalls {
    return {
      takes: (name) => name === "generate_image",
      admit: async () => {
        const { timezone } = await this.prisma.user.findUniqueOrThrow({
          where: { id: RequestContext.userId() },
          select: { timezone: true },
        });
        await admitPicture(this.prisma, createRedisReservations(this.redis), timezone);
      },
      queue: async (record) => {
        const job = await this.jobOf(record.runId, record.id, fromTelegram);
        // the id of the call as the id of the job, so a double tap draws once
        await this.queue.add(PICTURE_QUEUE_NAME, job, {
          jobId: record.id,
          removeOnComplete: true,
          removeOnFail: 100,
        });
      },
    };
  }

  private async jobOf(
    runId: string,
    toolCallId: string,
    fromTelegram: boolean,
  ): Promise<PictureJob> {
    const { conversationId } = await this.prisma.agentRun.findUniqueOrThrow({
      where: { id: runId },
      select: { conversationId: true },
    });
    // a background task works in a hidden conversation, pays from its own spending and reports elsewhere
    const task = await this.prisma.backgroundTask.findFirst({
      where: { workConversationId: conversationId },
      select: { id: true, conversationId: true },
    });
    return {
      userId: RequestContext.userId(),
      toolCallId,
      usageSource: task ? usageSourceOf(task.id) : `run:${runId}`,
      reportTo: task?.conversationId ?? conversationId,
      fromTelegram,
    };
  }
}
