import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  redact,
  RequestContext,
} from "@mosaic/core";
import type { ModuleInstallState } from "@mosaic/db";
import { ModulePackages, type PackageReview } from "@mosaic/module-runtime";
import { ModuleDrafts } from "@mosaic/studio";
import type { InstallDecision } from "@mosaic/telegram";
import { Injectable, Logger, type OnApplicationBootstrap } from "@nestjs/common";
import { InstallQuestions } from "../telegram/install-questions.service.ts";
import { asTelegramOwner } from "../telegram/as-owner.ts";
import { InstallRequestAnnouncer } from "./install-request-announcer.service.ts";
import { auditTelegramAnswer } from "./install-request-audit.ts";
import {
  expireStale,
  type InstalledResult,
  LocalizedSchema,
  outcomeOf,
  REQUEST_FIELDS,
  type RequestInfo,
} from "./install-request-rows.ts";
import { InstallRequestErrors } from "./install-requests.errors.ts";
import type { z } from "zod";

export interface PendingInstall {
  request: RequestInfo;
  review: PackageReview;
}

interface AnsweredModule {
  name: z.output<typeof LocalizedSchema>;
  version: string;
}

type Approval =
  | { kind: "installed"; request: RequestInfo; result: InstalledResult }
  | { kind: "gone" }
  | { kind: "changed" };

/** Installs started by the agent or on the server wait here for the administrator's yes, on the web or in Telegram (ADR-0084) */
@Injectable()
export class ModuleInstallRequests implements OnApplicationBootstrap {
  private readonly logger = new Logger(ModuleInstallRequests.name);

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly packages: ModulePackages,
    private readonly drafts: ModuleDrafts,
    private readonly questions: InstallQuestions,
    private readonly announcer: InstallRequestAnnouncer,
  ) {}

  onApplicationBootstrap(): void {
    this.questions.handle((telegramId, messageId, requestId, approve) =>
      this.answerInTelegram(telegramId, messageId, requestId, approve),
    );
  }

  /** The requests of the administrator in front of the web, each with what installing it would change */
  async pending(): Promise<PendingInstall[]> {
    await expireStale(this.prisma);
    const rows = await this.prisma.moduleInstallRequest.findMany({
      where: { state: "pending" },
      orderBy: { createdAt: "asc" },
    });
    const listed: PendingInstall[] = [];
    for (const row of rows) {
      if (row.archive === null) continue;
      const review = await this.packages.review(row.archive);
      // new code of the agent always starts isolated, whatever the installed version ran as
      listed.push({
        request: row,
        review: row.source === "agent" ? { ...review, trust: "isolated" } : review,
      });
    }
    return listed;
  }

  /** The web's yes; the route asks for a fresh second factor first */
  async approveOnWeb(id: string): Promise<{ request: RequestInfo; result: InstalledResult }> {
    const userId = RequestContext.userId();
    await this.exists(id);
    const approval = await this.approve(userId, id);
    await this.announcer.closeQuestion(id);
    switch (approval.kind) {
      case "installed":
        return { request: approval.request, result: approval.result };
      case "gone":
        throw new AppError(InstallRequestErrors.MODULE_INSTALL_REQUEST_GONE);
      case "changed":
        throw new AppError(InstallRequestErrors.MODULE_INSTALL_REQUEST_STALE);
      default:
        return approval satisfies never;
    }
  }

  async declineOnWeb(id: string): Promise<RequestInfo> {
    const userId = RequestContext.userId();
    await this.exists(id);
    const declined = await this.decline(userId, id);
    await this.announcer.closeQuestion(id);
    if (!declined) throw new AppError(InstallRequestErrors.MODULE_INSTALL_REQUEST_GONE);
    return declined;
  }

  /** another account's request reads as no request at all */
  private async exists(id: string): Promise<void> {
    const found = await this.prisma.moduleInstallRequest.findFirst({
      where: { id },
      select: { id: true },
    });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
  }

  private async approve(userId: string, id: string): Promise<Approval> {
    const now = new Date();
    // only the answer that moves the row out of pending acts on it
    const claimed = await this.prisma.moduleInstallRequest.updateMany({
      where: { id, userId, state: "pending", expiresAt: { gt: now } },
      data: { state: "approved", resolvedAt: now },
    });
    if (claimed.count === 0) return { kind: "gone" };
    const row = await this.prisma.moduleInstallRequest.findFirstOrThrow({ where: { id } });
    const drop = (state: ModuleInstallState) =>
      this.prisma.moduleInstallRequest.update({
        where: { id },
        data: { state, archive: null },
        select: REQUEST_FIELDS,
      });
    const installed = await this.prisma.modulePackage.findUnique({
      where: { moduleId: row.moduleId },
      select: { sha256: true },
    });
    // the rights were shown against the build installed then; another one by now voids the comparison
    if ((installed?.sha256 ?? null) !== row.baseSha256 || row.archive === null) {
      await drop("expired");
      return { kind: "changed" };
    }
    const archive = row.archive;
    try {
      const result = await this.packages.install(
        archive,
        // the administrator saw the signature and every right before saying yes
        { confirmUnsigned: true, confirmPermissions: true },
        // new code of the agent starts isolated even over a promoted version, as on the studio route
        row.source === "agent" ? "isolated" : "keep",
      );
      if (row.source === "agent" && row.draftName !== null) {
        await this.drafts.markInstalled(userId, row.draftName, archive);
      }
      return { kind: "installed", request: await drop("approved"), result };
    } catch (error: unknown) {
      await drop("failed");
      throw error;
    }
  }

  private async decline(userId: string, id: string): Promise<RequestInfo | null> {
    const now = new Date();
    const declined = await this.prisma.moduleInstallRequest.updateMany({
      where: { id, userId, state: "pending", expiresAt: { gt: now } },
      data: { state: "declined", archive: null, resolvedAt: now },
    });
    if (declined.count === 0) return null;
    return this.prisma.moduleInstallRequest.findFirstOrThrow({
      where: { id },
      select: REQUEST_FIELDS,
    });
  }

  /** `telegramId` and `messageId` come from the verified update; the callback data only names the request */
  private async answerInTelegram(
    telegramId: bigint,
    messageId: number,
    requestId: string,
    approve: boolean,
  ): Promise<InstallDecision> {
    const ignored: InstallDecision = { kind: "ignored" };
    return asTelegramOwner(this.prisma, telegramId, ignored, async (owner) => {
      if (owner.role !== "administrator") return ignored;
      await expireStale(this.prisma);
      // scoped to the sender: someone else's request is not found
      const row = await this.prisma.moduleInstallRequest.findFirst({
        where: { id: requestId },
        select: REQUEST_FIELDS,
      });
      if (!row || row.telegramMessageId !== messageId) return ignored;
      const module = { name: LocalizedSchema.parse(row.name), version: row.version };
      const settled = outcomeOf(row.state);
      if (settled !== null) return { kind: settled, ...module };
      if (approve) {
        const admin = await this.prisma.user.findUniqueOrThrow({
          where: { id: owner.id },
          select: { totpEnabledAt: true },
        });
        // a Telegram account alone does not stand in for the second factor
        if (admin.totpEnabledAt !== null) return { kind: "stepUp" };
      }
      // the bot replaces the question with the outcome itself
      await this.prisma.moduleInstallRequest.update({
        where: { id: row.id },
        data: { messageClosed: true },
        select: { id: true },
      });
      return approve
        ? this.approveInTelegram(owner.id, row, module)
        : this.declineInTelegram(owner.id, row, module);
    });
  }

  private async declineInTelegram(
    userId: string,
    row: RequestInfo,
    module: AnsweredModule,
  ): Promise<InstallDecision> {
    const declined = await this.decline(userId, row.id);
    if (!declined) return { kind: "expired", ...module };
    await auditTelegramAnswer(this.prisma, userId, row, "module.install-decline", "success");
    return { kind: "declined", ...module };
  }

  private async approveInTelegram(
    userId: string,
    row: RequestInfo,
    module: AnsweredModule,
  ): Promise<InstallDecision> {
    try {
      const approval = await this.approve(userId, row.id);
      switch (approval.kind) {
        case "installed":
          await auditTelegramAnswer(
            this.prisma,
            userId,
            row,
            "module.install",
            "success",
            approval.result,
          );
          return { kind: "approved", ...module };
        case "gone":
        case "changed":
          await auditTelegramAnswer(
            this.prisma,
            userId,
            row,
            "module.install",
            "failed",
            undefined,
            approval.kind,
          );
          return { kind: "expired", ...module };
        default:
          return approval satisfies never;
      }
    } catch (error: unknown) {
      const code = error instanceof AppError ? error.code : "MODULE_INSTALL_FAILED";
      this.logger.error(`install of ${row.moduleId} failed: ${redact(String(error))}`);
      await auditTelegramAnswer(
        this.prisma,
        userId,
        row,
        "module.install",
        "failed",
        undefined,
        code,
      );
      return { kind: "failed", ...module };
    }
  }
}
