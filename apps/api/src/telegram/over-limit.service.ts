import { rejected } from "./refusals.ts";
import { randomBytes } from "node:crypto";
import { AgentErrors } from "@mosaic/agent";
import { AppError, InjectRedis } from "@mosaic/core";
import type { SendOutcome, SpendDecision } from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { z } from "zod";
import { ConversationsService } from "../agent/conversations.service.ts";
import { ownedEntry } from "./owned-entry.ts";

const KEY = (token: string): string => `tg:over:${token}`;
const KEPT_SECONDS = 24 * 60 * 60;

const RequestSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("send"),
    conversationId: z.string(),
    text: z.string(),
    attachmentIds: z.array(z.string()).optional(),
    extraParts: z.array(z.record(z.string(), z.union([z.string(), z.number()]))).optional(),
  }),
  z.object({ kind: z.literal("regenerate"), conversationId: z.string() }),
]);

export type SpendRequest = z.infer<typeof RequestSchema>;

const KeptSchema = z.object({ userId: z.string(), request: RequestSchema });

/** the request waits in Redis until the owner answers about the limit */
@Injectable()
export class OverLimitService {
  constructor(
    @InjectRedis() private readonly redis: Redis,
    private readonly conversations: ConversationsService,
  ) {}

  private async run(
    request: SpendRequest,
    overLimit: boolean,
  ): Promise<{ kind: "started"; runId: string; queued: boolean; freshPartId?: string }> {
    if (request.kind === "regenerate") {
      const again = await this.conversations.regenerate(
        request.conversationId,
        undefined,
        overLimit,
      );
      return { kind: "started", runId: again.runId, queued: again.queued };
    }
    const { conversationId, text, attachmentIds, extraParts } = request;
    const sent = await this.conversations.send(conversationId, text, "telegram", {
      attachmentIds,
      extraParts,
      overLimit,
    });
    return {
      kind: "started",
      runId: sent.runId,
      queued: sent.queued,
      ...(sent.startedPartId !== null && { freshPartId: sent.startedPartId }),
    };
  }

  /** Starts the run, or keeps the request and asks when a limit of the hub is used up */
  async start(
    userId: string,
    request: SpendRequest,
  ): Promise<Extract<SendOutcome, { kind: "started" | "over_limit" }>> {
    try {
      return await this.run(request, false);
    } catch (error: unknown) {
      if (!(error instanceof AppError) || error.code !== AgentErrors.AI_BUDGET_CONFIRM_REQUIRED) {
        throw error;
      }
      const token = randomBytes(12).toString("base64url");
      await this.redis.set(KEY(token), JSON.stringify({ userId, request }), "EX", KEPT_SECONDS);
      const cost = error.params?.["costRub"];
      return { kind: "over_limit", token, costRub: typeof cost === "number" ? cost : null };
    }
  }

  async answer(userId: string, token: string, approve: boolean): Promise<SpendDecision> {
    // taken, not read: two presses must not send twice
    const raw = await this.redis.getdel(KEY(token));
    const kept = ownedEntry(raw, KeptSchema, userId);
    if (!kept) return { kind: "gone" };
    if (!approve) return { kind: "dropped" };
    try {
      return await this.run(kept.request, true);
    } catch (error: unknown) {
      if (error instanceof AppError) return rejected(error);
      throw error;
    }
  }
}
