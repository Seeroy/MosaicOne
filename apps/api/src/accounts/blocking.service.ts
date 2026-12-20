import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  runAsSystem,
  runAsUser,
} from "@mosaic/core";
import type { User } from "@mosaic/db";
import { Injectable, Logger } from "@nestjs/common";
import { ConversationsService } from "../agent/conversations.service.ts";
import { SessionRevocations } from "../auth/session-revocations.ts";
import { BotService } from "../telegram/bot.service.ts";
import { AccountErrors } from "./accounts.errors.ts";

export interface BlockResult {
  user: User;
  /** the moment stamped on what was ended, so that a failed deletion can take it back */
  at: Date;
  /** what was ended, for the audit log */
  ended: { sessions: number; tokens: number; runs: number };
}

/** Blocking closes every way in and keeps the data; queued work is refused where it is picked up, by `blockedAt` (ADR-0076) */
@Injectable()
export class AccountBlocking {
  private readonly logger = new Logger("Accounts");

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly revocations: SessionRevocations,
    private readonly conversations: ConversationsService,
    private readonly bot: BotService,
  ) {}

  async block(userId: string): Promise<BlockResult> {
    const target = await this.find(userId);
    if (target.role === "administrator") throw new AppError(AccountErrors.ACCOUNT_IS_ADMINISTRATOR);
    return this.shutOut(target);
  }

  /** the way in is closed for good, as deleting an account needs it before the data goes; any role */
  async shutOutForDeletion(userId: string): Promise<BlockResult> {
    return this.shutOut(await this.find(userId));
  }

  /** waits for the runs that were stopped to stop, so that none of them writes into what is deleted next */
  async awaitRuns(userId: string, timeoutMs: number): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const going = await runAsSystem(() =>
        this.prisma.agentRun.count({ where: { userId, status: { in: ["queued", "running"] } } }),
      );
      if (going === 0) return;
      await Bun.sleep(100);
    }
  }

  private async shutOut(target: User): Promise<BlockResult> {
    const userId = target.id;
    const now = new Date();
    const done = await runAsSystem(() =>
      this.prisma.$transaction(async (tx) => {
        const user = await tx.user.update({
          where: { id: userId },
          data: { blockedAt: target.blockedAt ?? now },
        });
        const sessions = await tx.session.updateManyAndReturn({
          where: { userId, revokedAt: null },
          data: { revokedAt: now },
          select: { id: true },
        });
        const tokens = await tx.apiToken.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: now },
        });
        await tx.pushSubscription.deleteMany({ where: { userId } });
        await tx.loginChallenge.updateMany({
          where: { userId, status: { in: ["pending", "confirmed"] } },
          data: { status: "denied" },
        });
        await tx.jobRun.updateMany({
          where: { userId, status: "queued" },
          data: { status: "skipped", errorCode: AccountErrors.ACCOUNT_BLOCKED, finishedAt: now },
        });
        return { user, sessions: sessions.map((row) => row.id), tokens: tokens.count };
      }),
    );
    this.revocations.publish(done.sessions);
    this.revocations.publishAccount(userId);
    const runs = await this.stopRuns(userId);
    await this.bot.dropMenu(done.user.telegramId);
    return {
      user: done.user,
      at: now,
      ended: { sessions: done.sessions.length, tokens: done.tokens, runs },
    };
  }

  /** gives back what a shut out of a deletion that did not happen took: the way in, sessions and tokens */
  async reopen(
    userId: string,
    closed: Pick<BlockResult, "at">,
    wasBlockedAt: Date | null,
  ): Promise<void> {
    await runAsSystem(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.user.update({ where: { id: userId }, data: { blockedAt: wasBlockedAt } });
        await tx.session.updateMany({
          where: { userId, revokedAt: closed.at },
          data: { revokedAt: null },
        });
        await tx.apiToken.updateMany({
          where: { userId, revokedAt: closed.at },
          data: { revokedAt: null },
        });
      }),
    );
    await this.bot.applyMenu();
  }

  /** sessions and tokens stay ended: the person signs in and makes new ones */
  async unblock(userId: string): Promise<User> {
    await this.find(userId);
    const user = await runAsSystem(() =>
      this.prisma.user.update({ where: { id: userId }, data: { blockedAt: null } }),
    );
    await this.bot.applyMenu();
    return user;
  }

  private async find(userId: string): Promise<User> {
    const user = await runAsSystem(() => this.prisma.user.findUnique({ where: { id: userId } }));
    if (!user) throw new AppError(CommonErrors.NOT_FOUND);
    return user;
  }

  /** a run that cannot be stopped now is still refused by the worker and swept later */
  private async stopRuns(userId: string): Promise<number> {
    const going = await runAsSystem(() =>
      this.prisma.agentRun.findMany({
        where: { userId, status: { in: ["queued", "running"] } },
        select: { id: true },
      }),
    );
    for (const { id } of going)
      await runAsUser(userId, { type: "system" }, () => this.conversations.stop(id)).catch(
        (error: unknown) => this.logger.error(`run ${id} was not stopped: ${String(error)}`),
      );
    return going.length;
  }
}
