import {
  AppError,
  type Database,
  InjectPrisma,
  InjectRedis,
  recordAudit,
  redact,
  RequestContext,
  runAsSystem,
} from "@mosaic/core";
import { describePermissions, manifestOf, ModulePackages } from "@mosaic/module-runtime";
import type { ApprovalOutcome } from "@mosaic/telegram";
import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import type { Redis } from "ioredis";
import { z } from "zod";
import { OwnerApprovals } from "../telegram/approvals.service.ts";
import { ModulePackageErrors } from "./module-packages.errors.ts";

type PackageRow = NonNullable<Awaited<ReturnType<ModulePackages["find"]>>>;

const REQUEST_TTL_SECONDS = 10 * 60;
const keyOf = (requestId: string): string => `module:trust:${requestId}`;

const PendingSchema = z.object({
  userId: z.string(),
  slug: z.string(),
  /** the build the owner was asked about: an update in between voids the request */
  sha256: z.string(),
  confirmUnsigned: z.boolean(),
});

export interface TrustRequestResult {
  row: PackageRow;
  /** done: the package is trusted now; telegram: it will be once the owner confirms in the chat */
  confirmation: "done" | "telegram";
}

/** Isolated to trusted: with a bot the step-up on the web is not enough, the owner confirms in Telegram too */
@Injectable()
export class ModuleTrust implements OnModuleInit {
  private readonly logger = new Logger(ModuleTrust.name);

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly packages: ModulePackages,
    private readonly approvals: OwnerApprovals,
  ) {}

  onModuleInit(): void {
    this.approvals.handle((telegramId, requestId, approve) =>
      this.decide(telegramId, requestId, approve),
    );
  }

  async request(slug: string, confirmUnsigned: boolean): Promise<TrustRequestResult> {
    // refused for the same reasons as the promotion itself, before anyone is bothered in Telegram
    const row = await this.packages.checkPromotion(slug, { confirmUnsigned });
    const userId = RequestContext.userId();
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { telegramId: true },
    });
    if (!this.approvals.available) {
      return { row: await this.packages.promote(slug, { confirmUnsigned }), confirmation: "done" };
    }
    const requestId = crypto.randomUUID();
    const pending: z.input<typeof PendingSchema> = {
      userId,
      slug,
      sha256: row.sha256,
      confirmUnsigned,
    };
    await this.redis.set(keyOf(requestId), JSON.stringify(pending), "EX", REQUEST_TTL_SECONDS);
    const manifest = manifestOf(row);
    try {
      await this.approvals.send(user.telegramId, {
        requestId,
        name: manifest.name,
        version: row.version,
        author: manifest.author.name,
        unsigned: row.signature !== "signed",
        risky: describePermissions(manifest.permissions, manifest.shares)
          .filter((grant) => grant.elevated)
          .map((grant) =>
            grant.items.length > 0 ? `${grant.id}: ${grant.items.join(", ")}` : grant.id,
          ),
      });
    } catch (error: unknown) {
      await this.redis.del(keyOf(requestId));
      // promoting anyway would let a silent bot lower the bar, so the owner is told instead
      throw new AppError(ModulePackageErrors.MODULE_TRUST_UNSENT, {
        detail: redact(String(error)),
        cause: error,
      });
    }
    return { row, confirmation: "telegram" };
  }

  private async decide(
    telegramId: bigint,
    requestId: string,
    approve: boolean,
  ): Promise<ApprovalOutcome> {
    const owner = await runAsSystem(() =>
      this.prisma.user.findUnique({ where: { telegramId }, select: { id: true } }),
    );
    const raw = await this.redis.get(keyOf(requestId));
    if (!owner || raw === null) return "expired";
    const pending = PendingSchema.parse(JSON.parse(raw));
    if (pending.userId !== owner.id) return "expired";
    // two presses at once: only the one that removes the request acts on it
    if ((await this.redis.del(keyOf(requestId))) === 0) return "expired";
    const before = await this.packages.find(pending.slug);
    if (!before || before.sha256 !== pending.sha256) return "expired";
    const entry = {
      userId: owner.id,
      action: "module.trust",
      category: "module",
      source: "telegram",
      actor: "owner",
      moduleId: before.slug,
      resourceType: "module_package",
      resourceId: before.id,
      resourceName: before.slug,
    } as const;
    if (!approve) {
      await recordAudit(this.prisma, { ...entry, result: "failed", error: "declined" });
      return "declined";
    }
    try {
      const row = await this.packages.promote(pending.slug, {
        confirmUnsigned: pending.confirmUnsigned,
      });
      await recordAudit(this.prisma, {
        ...entry,
        changes: [{ field: "trust", from: before.trust, to: row.trust }],
        details: { signature: row.signature, confirmedUnsigned: pending.confirmUnsigned },
        result: "success",
      });
      return "approved";
    } catch (error: unknown) {
      const message = redact(String(error));
      this.logger.error(`promotion of ${pending.slug} failed: ${message}`);
      await recordAudit(this.prisma, { ...entry, result: "failed", error: message });
      return "failed";
    }
  }
}
