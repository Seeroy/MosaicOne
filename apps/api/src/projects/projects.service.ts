import { projectMemoryPath, projectTag } from "@mosaic/agent";
import { ArtifactService, MemoryFolder } from "@mosaic/artifacts";
import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  isUniqueViolation,
  RequestContext,
  type Transaction,
  toJson,
} from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { Injectable } from "@nestjs/common";
import type { z } from "zod";
import { AiSettingsService } from "../agent/ai-settings.service.ts";
import { ConversationsService } from "../agent/conversations.service.ts";
import { BotService } from "../telegram/bot.service.ts";
import type { CreateProjectBodySchema, UpdateProjectBodySchema } from "./projects.schemas.ts";
import type { Prisma } from "@mosaic/db";

const MAX_PROJECTS = 200;
const FILES_SHOWN = 200;
const RECORDS_SHOWN = 100;
const CREATE_ATTEMPTS = 3;

const COUNTS = {
  _count: {
    select: {
      conversations: { where: { archivedAt: null } },
      files: { where: { artifact: { deletedAt: null } } },
    },
  },
} as const;

type CountedProject = Prisma.ProjectGetPayload<{ include: typeof COUNTS }>;

const projectView = (row: CountedProject) => ({
  id: row.id,
  title: row.title,
  instruction: row.instruction,
  mode: row.mode,
  model:
    row.providerId !== null && row.model !== null
      ? { providerId: row.providerId, model: row.model }
      : null,
  pinned: row.pinned,
  memoryPath: row.memoryPath,
  tag: row.tag,
  telegramTopic: row.topicThreadId !== null,
  chatCount: row._count.conversations,
  fileCount: row._count.files,
  updatedAt: row.updatedAt,
});

@Injectable()
export class ProjectsService {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly artifacts: ArtifactService,
    private readonly settings: AiSettingsService,
    private readonly conversations: ConversationsService,
    private readonly modules: ModuleManager,
    private readonly bot: BotService,
  ) {}

  /** Pinned first, then by the latest change */
  async list() {
    const rows = await this.prisma.project.findMany({
      where: { deletedAt: null },
      orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
      take: MAX_PROJECTS,
      include: COUNTS,
    });
    return rows.map(projectView);
  }

  async detail(projectId: string) {
    const project = await this.view(projectId);
    const [files, chats, memory, records] = await Promise.all([
      this.artifacts.list({ projectId }, { limit: FILES_SHOWN, offset: 0 }),
      this.conversations.list(false, projectId),
      new MemoryFolder(this.prisma).read(project.memoryPath),
      this.recordsOf(project.tag),
    ]);
    return { project, files: files.items, chats, memory: memory?.content ?? null, ...records };
  }

  /** a token limited to some modules gets only their records */
  private async recordsOf(tag: string) {
    const found =
      tag === ""
        ? []
        : await this.modules.knowledge({
            userId: RequestContext.userId(),
            tag,
            words: [],
            limit: RECORDS_SHOWN,
          });
    const seen = found.filter((answer) => RequestContext.seesModule(answer.slug));
    return {
      records: seen.flatMap((answer) =>
        answer.records.map(({ id, title, path }) => ({ module: answer.slug, id, title, path })),
      ),
      recordCount: seen.reduce((sum, answer) => sum + answer.total, 0),
    };
  }

  async create(input: z.output<typeof CreateProjectBodySchema>) {
    const userId = RequestContext.userId();
    for (let attempt = 1; ; attempt += 1) {
      const memoryPath = projectMemoryPath(input.title, await this.takenPaths());
      try {
        const created = await this.prisma.project.create({
          data: { userId, ...input, memoryPath, tag: projectTag(input.title) },
          select: { id: true },
        });
        RequestContext.auditNote({ resourceId: created.id, resourceName: input.title });
        return this.view(created.id);
      } catch (error: unknown) {
        // two projects of one name at once: the second looks for a free path again
        if (!isUniqueViolation(error) || attempt >= CREATE_ATTEMPTS) throw error;
      }
    }
  }

  async update(projectId: string, input: z.output<typeof UpdateProjectBodySchema>) {
    const found = await this.need(projectId);
    // a foreign or missing connection is a 404 from here
    const chosen = input.model
      ? await this.settings.describeChat(input.model.providerId, input.model.model)
      : null;
    await this.prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id: projectId },
        data: {
          ...(input.title !== undefined && { title: input.title }),
          ...(input.instruction !== undefined && { instruction: input.instruction }),
          ...(input.mode !== undefined && { mode: input.mode }),
          ...(input.pinned !== undefined && { pinned: input.pinned }),
          ...(input.tag !== undefined && { tag: projectTag(input.tag) }),
          ...(input.model !== undefined && {
            providerId: input.model?.providerId ?? null,
            model: input.model?.model ?? null,
            modelDetected: chosen ? toJson(chosen.detected) : {},
          }),
        },
      });
      if (input.mode !== undefined) await this.passModeOn(tx, projectId, input.mode);
    });
    RequestContext.auditNote({ resourceName: input.title ?? found.title });
    return this.view(projectId);
  }

  /** chats become ordinary, artifacts and memory stay; `restore` brings it back */
  async remove(projectId: string): Promise<void> {
    const found = await this.need(projectId);
    await this.prisma.project.update({ where: { id: projectId }, data: { deletedAt: new Date() } });
    RequestContext.auditNote({ resourceName: found.title });
  }

  async restore(projectId: string) {
    const found = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: { not: null } },
    });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    await this.prisma.$transaction(async (tx) => {
      await tx.project.update({ where: { id: projectId }, data: { deletedAt: null } });
      // its chats were ordinary meanwhile and may have changed their mode
      await this.passModeOn(tx, projectId, found.mode);
    });
    RequestContext.auditNote({ resourceName: found.title });
    return this.view(projectId);
  }

  /** already attached ones stay as they are */
  async addFiles(projectId: string, artifactIds: readonly string[]) {
    const found = await this.need(projectId);
    const ids = [...new Set(artifactIds)];
    // a memory file, a trashed or a foreign artifact is not there to attach
    const owned = await this.prisma.artifact.count({
      where: { id: { in: ids }, deletedAt: null, memoryPath: null },
    });
    if (owned !== ids.length) throw new AppError(CommonErrors.NOT_FOUND);
    const userId = RequestContext.userId();
    await this.prisma.$transaction(async (tx) => {
      await tx.projectArtifact.createMany({
        data: ids.map((artifactId) => ({ userId, projectId, artifactId })),
        skipDuplicates: true,
      });
      await tx.project.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
    });
    RequestContext.auditNote({ resourceName: found.title, details: { artifactIds: ids } });
    return this.view(projectId);
  }

  /** Detaches an artifact; it stays in the library */
  async removeFile(projectId: string, artifactId: string): Promise<void> {
    const found = await this.need(projectId);
    const removed = await this.prisma.projectArtifact.deleteMany({
      where: { projectId, artifactId },
    });
    if (removed.count === 0) throw new AppError(CommonErrors.NOT_FOUND);
    RequestContext.auditNote({ resourceName: found.title, details: { artifactId } });
  }

  async openTopic(projectId: string) {
    const found = await this.need(projectId);
    RequestContext.auditNote({ resourceName: found.title });
    if (found.topicThreadId !== null) return this.view(projectId);
    const userId = RequestContext.userId();
    const owner = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { telegramId: true },
    });
    const threadId = await this.bot.openProjectTopic(owner.telegramId, found.title);
    await this.prisma.$transaction(async (tx) => {
      // another bot counts its threads anew, so the number may be left on a project linked to the old one
      await tx.project.updateMany({
        where: { userId, topicThreadId: threadId },
        data: { topicThreadId: null, topicConversationId: null },
      });
      await tx.project.update({
        where: { id: projectId },
        data: { topicThreadId: threadId, topicConversationId: null },
      });
    });
    return this.view(projectId);
  }

  /** the topic stays in Telegram, but messages in it no longer reach the project */
  async unlinkTopic(projectId: string): Promise<void> {
    const found = await this.need(projectId);
    await this.prisma.project.update({
      where: { id: projectId },
      data: { topicThreadId: null, topicConversationId: null },
    });
    RequestContext.auditNote({ resourceName: found.title });
  }

  private async view(projectId: string) {
    const row = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
      include: COUNTS,
    });
    if (!row) throw new AppError(CommonErrors.NOT_FOUND);
    return projectView(row);
  }

  private async need(projectId: string) {
    const found = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    return found;
  }

  /** includes deleted ones: a new project never adopts old text */
  private async takenPaths(): Promise<Set<string>> {
    const [projects, files] = await Promise.all([
      this.prisma.project.findMany({ select: { memoryPath: true } }),
      this.prisma.artifact.findMany({
        where: { memoryPath: { startsWith: "projects/" } },
        select: { memoryPath: true },
      }),
    ]);
    return new Set([
      ...projects.map((row) => row.memoryPath),
      ...files.flatMap((row) => (row.memoryPath === null ? [] : [row.memoryPath])),
    ]);
  }

  /** the place of the chat in the list stays */
  private async passModeOn(
    tx: Transaction,
    projectId: string,
    mode: "hub" | "memory" | "clean",
  ): Promise<void> {
    const chats = await tx.conversation.findMany({
      where: { projectId, mode: { not: mode } },
      select: { id: true, updatedAt: true },
    });
    for (const chat of chats) {
      await tx.conversation.update({
        where: { id: chat.id },
        data: { mode, updatedAt: chat.updatedAt },
      });
    }
  }
}
