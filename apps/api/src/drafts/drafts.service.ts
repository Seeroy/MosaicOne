import { AgentErrors, UNDO_WINDOW_MS } from "@mosaic/agent";
import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  isProblem,
  type ModuleProblem,
  RequestContext,
} from "@mosaic/core";
import type { Prisma } from "@mosaic/db";
import {
  type CarriedOut,
  DRAFT_LIFETIME_MS,
  draftErrorText,
  draftResult,
  type EntityInfo,
  type ModuleContribution,
  ModuleManager,
  saveDraftOnce,
  type ToolCallContext,
  waitingDraft,
} from "@mosaic/module-runtime";
import { Injectable } from "@nestjs/common";
import { DraftErrors } from "./drafts.errors.ts";
import type { ModuleDraftView } from "./drafts.schemas.ts";
import { currentToolContext } from "../auth/tool-context.ts";
import { auditDraft } from "./draft-audit.ts";
import { type DraftRow, type Payload, PayloadSchema } from "./draft-row.ts";
import { DraftViews } from "./draft-views.service.ts";

const MAX_LISTED = 50;

/** a write happens only on the owner's own request, whoever proposed it (ADR-0027) */
@Injectable()
export class ModuleDraftsService {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
    private readonly views: DraftViews,
  ) {}

  async list(now: Date = new Date()): Promise<ModuleDraftView[]> {
    const rows = await this.prisma.moduleDraft.findMany({
      where: waitingDraft(now),
      orderBy: { createdAt: "desc" },
      take: MAX_LISTED,
    });
    const context = await currentToolContext(this.prisma);
    return Promise.all(
      rows
        .filter((row) => RequestContext.seesModule(row.moduleSlug))
        .map((row) => this.views.view(row, context, now)),
    );
  }

  /** null once the draft is decided */
  async waitingView(id: string, now: Date = new Date()): Promise<ModuleDraftView | null> {
    const row = await this.prisma.moduleDraft.findFirst({
      where: { id, ...waitingDraft(now) },
    });
    if (!row || !RequestContext.seesModule(row.moduleSlug)) return null;
    return this.views.view(row, await currentToolContext(this.prisma), now);
  }

  /** the drafts a module proposed that the bot has not shown yet */
  unshown(slug: string): Promise<ModuleDraftView[]> {
    return this.proposed({ moduleSlug: slug, telegramMessageIds: { isEmpty: true } });
  }

  /** the drafts a message of the bot shows */
  shownIn(messageId: number): Promise<ModuleDraftView[]> {
    return this.proposed({ telegramMessageIds: { has: BigInt(messageId) } });
  }

  private async proposed(where: Prisma.ModuleDraftWhereInput): Promise<ModuleDraftView[]> {
    const now = new Date();
    const rows = await this.prisma.moduleDraft.findMany({
      where: { ...where, origin: "module", status: "pending", expiresAt: { gt: now } },
      orderBy: { createdAt: "asc" },
      take: MAX_LISTED,
    });
    const context = await currentToolContext(this.prisma);
    return Promise.all(
      rows
        .filter((row) => RequestContext.seesModule(row.moduleSlug))
        .map((row) => this.views.view(row, context, now)),
    );
  }

  /** same checks and duplicate search as for a module draft */
  async create(slug: string, entity: string, payload: Payload): Promise<ModuleDraftView> {
    this.entityOf(this.moduleOf(slug), entity);
    await this.check(slug, entity, payload);
    const row = await this.prisma.moduleDraft.create({
      data: {
        userId: RequestContext.userId(),
        moduleSlug: slug,
        kind: "entity",
        name: entity,
        payload,
        origin: "screen",
        expiresAt: new Date(Date.now() + DRAFT_LIFETIME_MS),
      },
    });
    return this.views.view(row, await currentToolContext(this.prisma));
  }

  async update(id: string, payload: Payload): Promise<ModuleDraftView> {
    const row = await this.find(id);
    // the input of a tool write is what the card showed: changing it would confirm something else
    if (row.kind !== "entity") throw new AppError(DraftErrors.DRAFT_NOT_PENDING);
    await this.check(row.moduleSlug, row.name, payload);
    const changed = await this.prisma.moduleDraft.updateMany({
      where: { id, status: "pending", expiresAt: { gt: new Date() } },
      data: { payload, error: null },
    });
    if (changed.count === 0) throw new AppError(DraftErrors.DRAFT_NOT_PENDING);
    return this.views.view(await this.find(id), await currentToolContext(this.prisma));
  }

  async decide(id: string, approve: boolean): Promise<ModuleDraftView> {
    const row = await this.find(id);
    if (!approve) {
      const now = new Date();
      const declined = await this.prisma.moduleDraft.updateMany({
        where: { id, ...waitingDraft(now) },
        data: { status: "declined", decidedAt: now },
      });
      if (declined.count === 0) throw new AppError(DraftErrors.DRAFT_NOT_PENDING);
      await auditDraft(this.prisma, row, "decline", "success");
      return this.views.view(await this.find(id), await currentToolContext(this.prisma));
    }
    const context = await currentToolContext(this.prisma);
    let saved: DraftRow | null;
    try {
      saved = await saveDraftOnce(this.prisma, id, () => this.carryOut(row, context));
    } catch (error: unknown) {
      await auditDraft(this.prisma, row, "save", "failed", draftErrorText(error));
      throw this.asProblem(error);
    }
    if (!saved) throw new AppError(DraftErrors.DRAFT_NOT_PENDING);
    await auditDraft(this.prisma, row, "save", "success");
    return this.views.view(saved, context);
  }

  async undo(id: string): Promise<ModuleDraftView> {
    const row = await this.find(id);
    const claimed = await this.prisma.moduleDraft.updateMany({
      where: { id, status: "saved", reversible: true, undoUntil: { gt: new Date() } },
      data: { status: "undone" },
    });
    if (claimed.count === 0) throw new AppError(AgentErrors.TOOL_CALL_NOT_UNDOABLE);
    const context = await currentToolContext(this.prisma);
    try {
      this.moduleOf(row.moduleSlug);
      await this.modules.undoTool(row.name, row.payload, context);
    } catch (error: unknown) {
      await this.prisma.moduleDraft.update({ where: { id }, data: { status: "saved" } });
      await auditDraft(this.prisma, row, "undo", "failed", draftErrorText(error));
      throw this.asProblem(error);
    }
    await auditDraft(this.prisma, row, "undo", "success");
    return this.views.view(await this.find(id), context);
  }

  /** same policy as the agent: reads and reversible writes run at once, the rest waits for the owner */
  async run(
    slug: string,
    tool: string,
    input: Payload,
  ): Promise<{ outcome: "done" | "confirm"; result: unknown; draft: ModuleDraftView | null }> {
    const module = this.moduleOf(slug);
    const spec = module.tools.includes(tool) ? this.modules.toolInfo(tool) : undefined;
    if (!spec) throw new AppError(CommonErrors.NOT_FOUND);
    const context = await currentToolContext(this.prisma);
    const base = {
      userId: context.userId,
      moduleSlug: slug,
      kind: "tool" as const,
      name: tool,
      payload: input,
      origin: "screen",
      expiresAt: new Date(Date.now() + DRAFT_LIFETIME_MS),
    };
    if (spec.kind === "destructive" || (spec.kind === "write" && !spec.reversible)) {
      const preview = await this.modules
        .previewTool(tool, input, context)
        .catch((error: unknown) => {
          throw this.asProblem(error);
        });
      const row = await this.prisma.moduleDraft.create({
        data: { ...base, preview: draftResult(preview) },
      });
      return { outcome: "confirm", result: null, draft: await this.views.view(row, context) };
    }
    let result: unknown;
    try {
      result = await this.modules.callTool(tool, input, context);
    } catch (error: unknown) {
      if (spec.kind === "write") {
        await auditDraft(this.prisma, base, "run", "failed", draftErrorText(error));
      }
      throw this.asProblem(error);
    }
    if (spec.kind === "read") return { outcome: "done", result: result ?? null, draft: null };
    const row = await this.prisma.moduleDraft.create({
      data: {
        ...base,
        status: "saved",
        result: draftResult(result),
        reversible: true,
        decidedAt: new Date(),
        undoUntil: new Date(Date.now() + UNDO_WINDOW_MS),
      },
    });
    await auditDraft(this.prisma, row, "run", "success");
    return { outcome: "done", result: result ?? null, draft: await this.views.view(row, context) };
  }

  private async find(id: string): Promise<DraftRow> {
    const row = await this.prisma.moduleDraft.findFirst({ where: { id } });
    // a token limited to some modules learns nothing about the drafts of the others
    if (!row || !RequestContext.seesModule(row.moduleSlug))
      throw new AppError(CommonErrors.NOT_FOUND);
    return row;
  }

  private moduleOf(slug: string): ModuleContribution {
    if (!RequestContext.seesModule(slug)) throw new AppError(CommonErrors.NOT_FOUND);
    const module = this.modules.contribution(slug);
    if (!module) throw new AppError(DraftErrors.MODULE_INACTIVE, { params: { module: slug } });
    return module;
  }

  private entityOf(module: ModuleContribution, name: string): EntityInfo {
    const entity = module.entities.find((candidate) => candidate.name === name);
    if (!entity) throw new AppError(CommonErrors.NOT_FOUND);
    return entity;
  }

  private async check(slug: string, entity: string, payload: Payload): Promise<void> {
    this.moduleOf(slug);
    const { errors } = await this.modules.checkEntity(slug, entity, payload);
    if (errors.length === 0) return;
    throw new AppError(CommonErrors.VALIDATION_FAILED, {
      errors: errors.map((error) => ({
        path: error.path === "" ? "payload" : `payload.${error.path}`,
        message: error.message,
      })),
    });
  }

  private async carryOut(row: DraftRow, context: ToolCallContext): Promise<CarriedOut> {
    const payload = PayloadSchema.parse(row.payload);
    if (row.kind === "entity") {
      // the module may have been updated since the draft was made: its schema decides today
      await this.check(row.moduleSlug, row.name, payload);
      const result = await this.modules.commitEntity(row.moduleSlug, row.name, payload, context);
      return { result, undoUntil: null };
    }
    const module = this.moduleOf(row.moduleSlug);
    const spec = module.tools.includes(row.name) ? this.modules.toolInfo(row.name) : undefined;
    if (!spec) throw new AppError(DraftErrors.MODULE_INACTIVE, { params: { module: module.slug } });
    return {
      result: await this.modules.callTool(row.name, payload, context),
      undoUntil: spec.reversible ? new Date(Date.now() + UNDO_WINDOW_MS) : null,
    };
  }

  private asProblem(error: unknown): AppError | ModuleProblem {
    if (isProblem(error)) return error;
    return new AppError(DraftErrors.MODULE_ACTION_FAILED, {
      detail: draftErrorText(error),
      cause: error,
    });
  }
}
