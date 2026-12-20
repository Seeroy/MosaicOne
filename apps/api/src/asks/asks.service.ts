import { aiUnavailableReason, type AiUnavailableReason } from "@mosaic/agent/ai-state";
import {
  askAboutRecords,
  AskErrors,
  AskPayloadSchema,
  type CardItem,
  type IntakeInfo,
  readAnswer,
  settleNotification,
  type SortJob,
  WAITING,
  withoutQuestions,
} from "@mosaic/agent/asks";
import { AgentErrors } from "@mosaic/agent";
import { AiErrors } from "@mosaic/ai";
import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  RequestContext,
  toJson,
} from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import type { FieldValue } from "@mosaic/renderer";
import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationShutdown,
  type OnModuleInit,
} from "@nestjs/common";
import type { Queue } from "bullmq";
import type { z } from "zod";
import type { ModuleDraftView } from "../drafts/drafts.schemas.ts";
import { ModuleDraftsService } from "../drafts/drafts.service.ts";
import { AskViewsService, intakeRef, isAcceptable } from "./ask-views.service.ts";
import type { AskView } from "./asks.schemas.ts";
import { AskRows } from "./ask-rows.service.ts";
import { AskSettingsService } from "./ask-settings.service.ts";
import { filledInput } from "./ask-forms.ts";

export const ASKS_QUEUE = Symbol("ASKS_QUEUE");

const MAX_LISTED = 20;
/** Long enough for a queued answer to be sorted */
const WORKING_MS = 60 * 60 * 1000;

type Values = Record<string, z.core.util.JSONType>;
export type AskChannel = "web" | "telegram";

export interface AskOutcome {
  ask: AskView;
  draft: ModuleDraftView | null;
}

const UNAVAILABLE = {
  disabled: AiErrors.AI_DISABLED,
  not_configured: AiErrors.AI_NOT_CONFIGURED,
  limit_day: AgentErrors.AI_BUDGET_SPENT,
  limit_period: AgentErrors.AI_BUDGET_SPENT,
  limit_shared: AgentErrors.AI_SHARED_LIMIT_SPENT,
} as const satisfies Record<AiUnavailableReason, unknown>;

/** a question only proposes: every write starts with the owner's answer and goes through module drafts (ADR-0052) */
@Injectable()
export class AsksService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger("Asks");
  private stopListening: (() => void) | undefined;

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
    private readonly drafts: ModuleDraftsService,
    private readonly views: AskViewsService,
    private readonly rows: AskRows,
    private readonly settings: AskSettingsService,
    @Inject(ASKS_QUEUE) private readonly queue: Queue,
  ) {}

  onModuleInit(): void {
    this.stopListening = askAboutRecords(this.prisma, this.modules, (message) =>
      this.logger.warn(message),
    );
  }

  async onApplicationShutdown(): Promise<void> {
    this.stopListening?.();
    await this.queue.close();
  }

  async list(now: Date = new Date()): Promise<AskView[]> {
    const rows = await this.prisma.agentAsk.findMany({
      where: { status: { in: [...WAITING] }, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
      take: MAX_LISTED,
    });
    const reader = await this.views.reader();
    return Promise.all(
      rows
        .filter((row) => row.moduleSlug === null || RequestContext.seesModule(row.moduleSlug))
        .map((row) => this.views.view(row, reader)),
    );
  }

  async get(id: string): Promise<AskView> {
    return this.views.view(await this.rows.find(id), await this.views.reader());
  }

  async decide(id: string, decision: "yes" | "no" | "never"): Promise<AskOutcome> {
    const row = await this.rows.waiting(id);
    const payload = AskPayloadSchema.parse(row.payload);
    if (decision === "never") {
      await this.settings.mute(row);
      await this.rows.close(row, "muted");
      return this.outcome(id, null);
    }
    if (decision === "no") {
      await this.rows.close(row, "declined");
      return this.outcome(id, null);
    }
    if (payload.kind === "hint") {
      await this.rows.close(row, "done");
      return this.outcome(id, null);
    }
    const targets = await this.views.targets(payload, row.userId);
    const [target] = targets;
    if (payload.kind !== "follow_up" || !target || !isAcceptable(payload, targets))
      throw new AppError(AskErrors.ASK_ANSWER_INVALID);
    const draft = await this.rows.claimed(row, () => this.write(target, payload.values));
    await this.rows.close(row, "done");
    return this.outcome(id, draft);
  }

  async value(id: string, text: string): Promise<AskOutcome> {
    const row = await this.rows.waiting(id);
    const payload = AskPayloadSchema.parse(row.payload);
    if (payload.kind !== "missing") throw new AppError(AskErrors.ASK_ANSWER_INVALID);
    const reader = await this.views.reader();
    const value =
      payload.choices.find((choice) => choice.value === text)?.value ??
      readAnswer(payload.answerType, text, reader.timeZone, new Date());
    if (value === null) throw new AppError(AskErrors.ASK_ANSWER_INVALID);
    const slug = payload.tool.slice(0, payload.tool.indexOf("."));
    const draft = await this.rows.claimed(row, () =>
      this.run(slug, payload.tool, { ...payload.input, [payload.field]: value }),
    );
    await this.rows.close(row, "done");
    return this.outcome(id, draft);
  }

  /** A form filled by hand: submitting it is the confirmation, no model is involved */
  async record(
    id: string,
    intake: string,
    values: Readonly<Record<string, FieldValue>>,
  ): Promise<AskOutcome> {
    const row = await this.rows.waiting(id);
    const payload = AskPayloadSchema.parse(row.payload);
    if (payload.kind !== "follow_up" && payload.kind !== "evening")
      throw new AppError(AskErrors.ASK_ANSWER_INVALID);
    const target = (await this.views.targets(payload, row.userId)).find(
      (item) => intakeRef(item) === intake,
    );
    if (!target) throw new AppError(AskErrors.ASK_INTAKE_UNAVAILABLE);
    const input = filledInput(target, payload.kind === "follow_up" ? payload.values : {}, values);
    const draft = await this.rows.claimed(row, () => this.write(target, input));
    if (payload.kind === "follow_up") {
      await this.rows.close(row, "done");
      return this.outcome(id, draft);
    }
    const gaps = payload.gaps.filter(
      (gap) => !(gap.slug === target.slug && gap.intake === target.intake.id),
    );
    const left = gaps.length > 0 || payload.card.some((item) => item.state !== "saved");
    await this.rows.keep(row, { ...payload, gaps }, left ? row.status : "done");
    return this.outcome(id, draft);
  }

  /** the worker turns the answer into a card, nothing is written yet */
  async answer(id: string, text: string, channel: AskChannel): Promise<AskView> {
    const row = await this.rows.waiting(id);
    if (row.kind !== "evening" && row.kind !== "follow_up")
      throw new AppError(AskErrors.ASK_ANSWER_INVALID);
    const reader = await this.views.reader();
    const reason = await aiUnavailableReason(this.prisma, reader.userId, reader.timeZone);
    if (reason !== null) throw new AppError(UNAVAILABLE[reason]);
    await this.rows.claim(row, {
      answeredIn: channel,
      error: null,
      expiresAt: new Date(Date.now() + WORKING_MS),
    });
    await settleNotification(this.prisma, row.id);
    const job: SortJob = { userId: row.userId, askId: row.id, text };
    try {
      await this.queue.add("sort", job, { removeOnComplete: true, removeOnFail: true });
    } catch (error: unknown) {
      await this.prisma.agentAsk.updateMany({
        where: { id: row.id },
        data: { status: row.status, expiresAt: row.expiresAt },
      });
      throw error;
    }
    return this.get(id);
  }

  /** items left out of the list are dropped */
  async confirm(
    id: string,
    items: ReadonlyArray<{ key: string; values: Readonly<Record<string, FieldValue>> }>,
  ): Promise<AskOutcome> {
    const row = await this.rows.waiting(id);
    const payload = AskPayloadSchema.parse(row.payload);
    if (row.status !== "ready" || (payload.kind !== "evening" && payload.kind !== "follow_up"))
      throw new AppError(AskErrors.ASK_NOT_WAITING);
    await this.rows.claim(row, {});
    const targets = await this.views.targets(payload, row.userId);
    const card: CardItem[] = [];
    let last: ModuleDraftView | null = null;
    for (const item of payload.card) {
      if (item.state === "saved") {
        card.push(item);
        continue;
      }
      const edited = items.find((candidate) => candidate.key === item.key);
      if (!edited) continue;
      const target = targets.find(
        (candidate) => candidate.slug === item.slug && candidate.intake.id === item.intake,
      );
      let input = item.values;
      try {
        if (!target) throw new AppError(AskErrors.ASK_INTAKE_UNAVAILABLE);
        input = filledInput(target, item.values, edited.values);
        last = await this.write(target, input);
        card.push({ ...item, values: input, state: "saved", draftId: last.id, error: null });
      } catch (error: unknown) {
        // one record that cannot be written must not take the others with it
        this.logger.warn(`an item of ${row.id} was not written: ${String(error)}`);
        const code = error instanceof AppError ? error.code : CommonErrors.INTERNAL;
        card.push({ ...item, values: input, state: "failed", error: code });
      }
    }
    const failed = card.some((item) => item.state === "failed");
    await this.rows.keep(
      row,
      { ...payload, card },
      failed ? "ready" : card.length > 0 ? "done" : "declined",
    );
    return this.outcome(id, last);
  }

  async undoable(id: string): Promise<boolean> {
    const drafts = await this.writtenDrafts(id);
    return (
      drafts.length > 0 &&
      (await this.prisma.moduleDraft.count({
        where: {
          id: { in: drafts },
          status: "saved",
          reversible: true,
          undoUntil: { gt: new Date() },
        },
      })) === drafts.length
    );
  }

  /** newest first; one that refuses does not stop the others */
  async undo(id: string): Promise<void> {
    const failures: unknown[] = [];
    for (const draftId of (await this.writtenDrafts(id)).toReversed()) {
      await this.drafts.undo(draftId).catch((error: unknown) => failures.push(error));
    }
    if (failures.length > 0) throw failures[0];
  }

  private async writtenDrafts(id: string): Promise<string[]> {
    const payload = AskPayloadSchema.parse((await this.rows.find(id)).payload);
    if (payload.kind !== "evening" && payload.kind !== "follow_up") return [];
    return payload.card.flatMap((item) => (item.draftId ? [item.draftId] : []));
  }

  /** One record taken off the card; a card with nothing left is a no */
  async drop(id: string, key: string): Promise<AskView> {
    const row = await this.rows.waiting(id);
    const payload = AskPayloadSchema.parse(row.payload);
    if (row.status !== "ready" || (payload.kind !== "evening" && payload.kind !== "follow_up"))
      throw new AppError(AskErrors.ASK_NOT_WAITING);
    await this.rows.claim(row, {});
    const card = payload.card.filter((item) => item.key !== key || item.state === "saved");
    const left = card.some((item) => item.state !== "saved");
    await this.rows.keep(row, { ...payload, card }, left ? "ready" : "declined");
    return this.get(id);
  }

  private async write(target: IntakeInfo, input: Values): Promise<ModuleDraftView> {
    return this.run(target.slug, target.tool.name, input);
  }

  /** runs at once when the tool can be undone, otherwise the answer is the confirmation */
  private run(slug: string, tool: string, input: Values): Promise<ModuleDraftView> {
    return withoutQuestions(async () => {
      const done = await this.drafts.run(slug, tool, input);
      if (!done.draft) throw new AppError(CommonErrors.BAD_REQUEST);
      if (done.outcome === "done") return done.draft;
      try {
        return await this.drafts.decide(done.draft.id, true);
      } catch (error: unknown) {
        // the answer failed as a whole, so no card of it is left to wait
        await this.drafts.decide(done.draft.id, false).catch(() => undefined);
        throw error;
      }
    });
  }

  private async outcome(id: string, draft: ModuleDraftView | null): Promise<AskOutcome> {
    return { ask: await this.get(id), draft };
  }

  /** What is remembered of the messages of the bot that belong to a question */
  async remember(id: string, messageId: number, expects: string | null): Promise<void> {
    const row = await this.rows.find(id);
    const payload = AskPayloadSchema.parse(row.payload);
    await this.prisma.agentAsk.updateMany({
      where: { id },
      data: {
        messageIds: { push: BigInt(messageId) },
        ...(expects !== null &&
          payload.kind !== "hint" && {
            payload: toJson({
              ...payload,
              prompts: { ...payload.prompts, [String(messageId)]: expects },
            }),
          }),
      },
    });
  }
}
