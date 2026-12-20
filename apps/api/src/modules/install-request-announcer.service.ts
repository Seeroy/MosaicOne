import { type Database, InjectPrisma, InjectRedis, redact, runAsSystem } from "@mosaic/core";
import {
  INSTALL_REQUESTS_CHANNEL,
  InstallRequestNoticeSchema,
  isOfficial,
  ModulePackages,
  type PackageReview,
} from "@mosaic/module-runtime";
import type { InstallQuestion } from "@mosaic/telegram";
import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from "@nestjs/common";
import type { Redis } from "ioredis";
import { InstallQuestions } from "../telegram/install-questions.service.ts";
import { auditInstallRequest } from "./install-request-audit.ts";
import {
  expireStale,
  LocalizedSchema,
  outcomeOf,
  REQUEST_FIELDS,
  type RequestInfo,
} from "./install-request-rows.ts";

const SWEEP_MS = 5 * 60 * 1000;

const safeJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/** Asks the administrator in Telegram about each new request once and shows there how it ended */
@Injectable()
export class InstallRequestAnnouncer implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(InstallRequestAnnouncer.name);
  private listener: Redis | undefined;
  private sweeper: ReturnType<typeof setInterval> | undefined;

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly packages: ModulePackages,
    private readonly questions: InstallQuestions,
  ) {}

  onApplicationBootstrap(): void {
    const listener = this.redis.duplicate();
    this.listener = listener;
    listener.on("message", (_channel, message) => {
      const notice = InstallRequestNoticeSchema.safeParse(safeJson(message));
      if (notice.success) void this.guard(() => this.take(notice.data.requestId));
    });
    void this.guard(() => listener.subscribe(INSTALL_REQUESTS_CHANNEL));
    // a notice sent while api was down, or before the bot came up, is caught up by the sweep
    this.sweeper = setInterval(() => void this.guard(() => this.sweep()), SWEEP_MS);
    this.sweeper.unref();
    void this.guard(() => this.sweep());
  }

  onModuleDestroy(): void {
    if (this.sweeper) clearInterval(this.sweeper);
    this.listener?.disconnect();
    this.listener = undefined;
  }

  /** The question in Telegram shows how it ended once it was answered elsewhere or went stale */
  async closeQuestion(id: string): Promise<void> {
    const bot = this.questions.bot;
    if (!bot) return;
    await runAsSystem(async () => {
      const row = await this.prisma.moduleInstallRequest.findUnique({
        where: { id },
        select: REQUEST_FIELDS,
      });
      const outcome = row ? outcomeOf(row.state) : null;
      if (!row || outcome === null || row.telegramMessageId === null || row.messageClosed) return;
      const closed = await this.prisma.moduleInstallRequest.updateMany({
        where: { id, messageClosed: false },
        data: { messageClosed: true },
      });
      if (closed.count === 0) return;
      const admin = await this.prisma.user.findUnique({
        where: { id: row.userId },
        select: { telegramId: true },
      });
      if (!admin) return;
      await bot
        .close(admin.telegramId, row.telegramMessageId, {
          outcome,
          name: LocalizedSchema.parse(row.name),
          version: row.version,
        })
        .catch((error: unknown) => {
          // a question deleted in the chat cannot be edited, and there is nothing left to tell
          this.logger.warn(`could not close the question ${id}: ${redact(String(error))}`);
        });
    });
  }

  private async guard(work: () => Promise<unknown>): Promise<void> {
    try {
      await work();
    } catch (error: unknown) {
      this.logger.error(`install requests: ${redact(String(error))}`);
    }
  }

  /** A request appeared or changed somewhere else: ask about it once, or close the question */
  private async take(requestId: string): Promise<void> {
    await runAsSystem(async () => {
      await expireStale(this.prisma);
      const row = await this.prisma.moduleInstallRequest.findUnique({
        where: { id: requestId },
        select: REQUEST_FIELDS,
      });
      if (!row) return;
      if (row.state !== "pending") {
        await this.closeQuestion(row.id);
        return;
      }
      const taken = await this.prisma.moduleInstallRequest.updateMany({
        where: { id: row.id, announcedAt: null },
        data: { announcedAt: new Date() },
      });
      if (taken.count === 0) return;
      await auditInstallRequest(this.prisma, row);
      await this.ask(row);
      // the requests this one superseded still show their buttons
      const superseded = await this.prisma.moduleInstallRequest.findMany({
        where: {
          userId: row.userId,
          moduleId: row.moduleId,
          state: "superseded",
          telegramMessageId: { not: null },
          messageClosed: false,
        },
        select: { id: true },
      });
      for (const { id } of superseded) await this.closeQuestion(id);
    });
  }

  private async ask(row: RequestInfo): Promise<void> {
    const bot = this.questions.bot;
    if (!bot) return;
    const full = await this.prisma.moduleInstallRequest.findUnique({
      where: { id: row.id },
      select: { archive: true },
    });
    const admin = await this.prisma.user.findUnique({
      where: { id: row.userId },
      select: { telegramId: true, totpEnabledAt: true },
    });
    if (!full?.archive || !admin) return;
    const review = await this.packages.review(full.archive);
    const messageId = await bot.send(admin.telegramId, questionOf(row, review, admin));
    await this.prisma.moduleInstallRequest.update({
      where: { id: row.id },
      data: { telegramMessageId: messageId },
      select: { id: true },
    });
    // answered on the web while the question was on its way
    await this.closeQuestion(row.id);
  }

  private async sweep(): Promise<void> {
    await runAsSystem(async () => {
      await expireStale(this.prisma);
      const open = await this.prisma.moduleInstallRequest.findMany({
        where: {
          OR: [
            { state: "pending", announcedAt: null },
            { state: { not: "pending" }, telegramMessageId: { not: null }, messageClosed: false },
          ],
        },
        select: { id: true },
      });
      for (const { id } of open) await this.take(id);
    });
  }
}

function questionOf(
  row: RequestInfo,
  review: PackageReview,
  admin: { totpEnabledAt: Date | null },
): InstallQuestion {
  const { manifest, signature } = review;
  return {
    requestId: row.id,
    name: manifest.name,
    moduleId: manifest.id,
    version: manifest.version,
    installedVersion: review.installedVersion,
    author: manifest.author.name,
    source: row.source,
    signature: isOfficial(signature) ? "official" : signature.status,
    publisherKey: signature.publisherKey,
    signatureConcern: review.concern,
    trust: row.source === "agent" ? "isolated" : review.trust,
    permissions: review.permissions,
    removed: review.removed,
    ownScreens: review.ownScreens,
    webOnly: admin.totpEnabledAt !== null,
  };
}
