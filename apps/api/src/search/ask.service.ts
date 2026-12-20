import { randomUUID } from "node:crypto";
import {
  AgentErrors,
  ASK_DEADLINE_MS,
  askCancelKey,
  AskJobSchema,
  AskOutcomeSchema,
  CORE_SEARCH_SOURCES,
  moduleSectionId,
  redactSecrets,
} from "@mosaic/agent";
import { askUnavailableReason, readHiddenSections, writeHiddenSections } from "@mosaic/agent/ask";
import { AiErrors } from "@mosaic/ai";
import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  InjectRedis,
  RequestContext,
} from "@mosaic/core";
import type { Redis } from "ioredis";
import { ModuleManager } from "@mosaic/module-runtime";
import { Inject, Injectable } from "@nestjs/common";
import type { Queue } from "bullmq";
import type { z } from "zod";
import type { AskStateSchema, AskStatusSchema, SectionListSchema } from "./ask.schemas.ts";
import { ASK_QUEUE } from "./ask.tokens.ts";

// answers are kept a quarter of an hour in the queue and nowhere else
const KEEP = { age: 900, count: 50 };
// the worker gives up at the deadline; past this much more nobody is going to answer
const GRACE_MS = 10_000;

type AskState = z.output<typeof AskStateSchema>;

const pending = (status: "queued" | "running"): AskState => ({
  status,
  answer: null,
  error: null,
});

const failed = (code: string): AskState => ({ status: "failed", answer: null, error: { code } });

const CANCELLED: AskState = { status: "cancelled", answer: null, error: null };

@Injectable()
export class AskService {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @Inject(ASK_QUEUE) private readonly queue: Queue,
    @InjectRedis() private readonly redis: Redis,
    private readonly modules: ModuleManager,
  ) {}

  private async reason(): Promise<z.output<typeof AskStatusSchema>["reason"]> {
    const userId = RequestContext.userId();
    const owner = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return askUnavailableReason(this.prisma, userId, owner.timezone);
  }

  async status(): Promise<z.output<typeof AskStatusSchema>> {
    const reason = await this.reason();
    return { available: reason === null, reason };
  }

  /** Queues a question; past a spending limit only one the owner agreed to (spec 11.5) */
  async ask(question: string, overLimit: boolean): Promise<{ id: string }> {
    const reason = await this.reason();
    if (reason === "disabled") throw new AppError(AiErrors.AI_DISABLED);
    if (reason === "not_configured") {
      throw new AppError(AiErrors.AI_NOT_CONFIGURED, { params: { role: "search" } });
    }
    if (reason !== null && !overLimit) {
      throw new AppError(AgentErrors.AI_BUDGET_CONFIRM_REQUIRED, {
        params: { limit: reason === "limit_day" ? "day" : "period" },
      });
    }
    const id = randomUUID();
    await this.queue.add(
      "ask",
      { userId: RequestContext.userId(), question: redactSecrets(question) },
      { jobId: id, attempts: 1, removeOnComplete: KEEP, removeOnFail: KEEP },
    );
    RequestContext.auditNote({ resourceId: id });
    return { id };
  }

  /** The job of a question of the owner; a foreign or forgotten one is a 404 */
  private async own(id: string) {
    // the state first: a job read before it could still lack the answer of a state read after
    const state = await this.queue.getJobState(id);
    const job = await this.queue.getJob(id);
    const asked = AskJobSchema.safeParse(job?.data);
    if (!job || !asked.success || asked.data.userId !== RequestContext.userId()) {
      throw new AppError(CommonErrors.NOT_FOUND);
    }
    return { state, job };
  }

  /** Takes a question back: one that waits is never asked, one being answered is cut short */
  async cancel(id: string): Promise<void> {
    const { state } = await this.own(id);
    // an answer that is there already stays
    if (state === "completed" || state === "failed") return;
    await this.redis.set(askCancelKey(id), "1", "EX", KEEP.age);
    RequestContext.auditNote({ resourceId: id });
  }

  async read(id: string): Promise<AskState> {
    const { state, job } = await this.own(id);
    if (state === "completed") {
      const outcome = AskOutcomeSchema.parse(job.returnvalue);
      switch (outcome.status) {
        case "done":
          return { status: "done", answer: outcome.answer, error: null };
        case "failed":
          return { status: "failed", answer: null, error: outcome.error };
        case "cancelled":
          return CANCELLED;
        default:
          return outcome satisfies never;
      }
    }
    if ((await this.redis.exists(askCancelKey(id))) === 1) return CANCELLED;
    if (state === "failed") return failed(CommonErrors.INTERNAL);
    if (Date.now() - job.timestamp > ASK_DEADLINE_MS + GRACE_MS) {
      return failed(AiErrors.AI_TIMEOUT);
    }
    return pending(state === "active" ? "running" : "queued");
  }

  /** What a question can look through, and which of it the owner keeps from the model */
  async sections(): Promise<z.output<typeof SectionListSchema>> {
    const hidden = new Set(await readHiddenSections(this.prisma, RequestContext.userId()));
    // a tool is named after its module
    const lookups = new Set(
      this.modules.listTools().flatMap((tool) => (tool.lookup ? [tool.name.split(".")[0]] : [])),
    );
    const modules = this.modules
      .contributions()
      .filter(({ slug, searchProviders }) => searchProviders.length > 0 || lookups.has(slug))
      .map((contribution) => ({ id: moduleSectionId(contribution.slug), name: contribution.name }));
    const core = CORE_SEARCH_SOURCES.map((id) => ({ id, name: null }));
    return {
      sections: [...core, ...modules].map((section) => ({
        ...section,
        shared: !hidden.has(section.id),
      })),
    };
  }

  async keep(hidden: readonly string[]): Promise<z.output<typeof SectionListSchema>> {
    const userId = RequestContext.userId();
    const before = await readHiddenSections(this.prisma, userId);
    await writeHiddenSections(this.prisma, userId, hidden);
    RequestContext.auditNote({
      changes: [{ field: "hidden", from: before, to: [...hidden].toSorted() }],
    });
    return this.sections();
  }
}
