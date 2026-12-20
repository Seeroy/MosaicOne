import {
  type Database,
  hashToken,
  InjectPrisma,
  RateLimiter,
  recordAudit,
  runAsSystem,
} from "@mosaic/core";
import type { LoginAnswer, LoginOpened } from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";

const MAX_CODE_ATTEMPTS = 3;
// opening links is the person's own doing, a flood of them is not
const OPEN_LIMIT = { name: "login:open", max: 10, windowSeconds: 600 } as const;
/** a code typed shortly after its request died is still about it, not a message to the assistant */
const LATE_CODE_MS = 10 * 60 * 1000;

/** A browser sign-in belongs to nobody until its link is opened in the bot, and only the code on the page confirms it (ADR-0076) */
@Injectable()
export class SignInRequests {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly limiter: RateLimiter,
  ) {}

  /** `telegramId` must come from a verified Telegram update */
  async open(telegramId: bigint, link: string): Promise<LoginOpened> {
    const hit = await this.limiter.hit(OPEN_LIMIT, telegramId.toString());
    if (!hit.allowed) return { kind: "limited" };
    return runAsSystem(async () => {
      const userId = await this.activeUser(telegramId);
      const challenge = await this.prisma.loginChallenge.findUnique({
        where: { linkHash: hashToken(link) },
      });
      const now = new Date();
      if (!userId || !challenge) return { kind: "expired" };
      const claimed = await this.prisma.loginChallenge.updateMany({
        // the first person to open a link keeps it, nobody can take it over
        where: {
          id: challenge.id,
          status: "pending",
          expiresAt: { gt: now },
          OR: [{ userId: null }, { userId }],
        },
        data: { userId },
      });
      if (claimed.count === 0) return { kind: "expired" };
      // one page waits for a code at a time, so a typed code has one meaning
      await this.prisma.loginChallenge.updateMany({
        where: { userId, status: "pending", id: { not: challenge.id } },
        data: { status: "denied" },
      });
      return {
        kind: "opened",
        challengeId: challenge.id,
        ip: challenge.ip,
        userAgent: challenge.userAgent,
      };
    });
  }

  /** null when no page waits for a code from this person */
  async answer(telegramId: bigint, code: string): Promise<LoginAnswer | null> {
    return runAsSystem(async () => {
      const userId = await this.activeUser(telegramId);
      if (!userId) return null;
      const now = Date.now();
      const challenge = await this.prisma.loginChallenge.findFirst({
        where: { userId, status: "pending", expiresAt: { gt: new Date(now - LATE_CODE_MS) } },
        orderBy: { createdAt: "desc" },
      });
      if (!challenge) return null;
      const waiting = { id: challenge.id, status: "pending" } as const;
      if (challenge.expiresAt.getTime() < now) {
        await this.prisma.loginChallenge.updateMany({ where: waiting, data: { status: "denied" } });
        return { kind: "expired" };
      }
      if (challenge.code === code) {
        const confirmed = await this.prisma.loginChallenge.updateMany({
          where: { ...waiting, attempts: { lt: MAX_CODE_ATTEMPTS } },
          data: { status: "confirmed" },
        });
        return confirmed.count > 0 ? { kind: "confirmed" } : { kind: "expired" };
      }
      // counted in the database, so codes sent at once cannot share one attempt
      const [counted] = await this.prisma.loginChallenge.updateManyAndReturn({
        where: waiting,
        data: { attempts: { increment: 1 } },
        select: { attempts: true },
      });
      if (!counted) return { kind: "expired" };
      const left = MAX_CODE_ATTEMPTS - counted.attempts;
      if (left > 0) return { kind: "wrong", left };
      await this.prisma.loginChallenge.updateMany({ where: waiting, data: { status: "denied" } });
      await this.auditRefusal(userId, challenge);
      return { kind: "denied" };
    });
  }

  async decline(telegramId: bigint, challengeId: string): Promise<"ok" | "expired"> {
    return runAsSystem(async () => {
      const userId = await this.activeUser(telegramId);
      if (!userId) return "expired";
      const [declined] = await this.prisma.loginChallenge.updateManyAndReturn({
        where: { id: challengeId, userId, status: "pending" },
        data: { status: "denied" },
      });
      if (!declined) return "expired";
      await this.auditRefusal(userId, declined);
      return "ok";
    });
  }

  private async activeUser(telegramId: bigint): Promise<string | null> {
    const user = await this.prisma.user.findFirst({
      where: { telegramId, blockedAt: null },
      select: { id: true },
    });
    return user?.id ?? null;
  }

  private auditRefusal(
    userId: string,
    challenge: { ip: string | null; userAgent: string | null },
  ): Promise<void> {
    return recordAudit(this.prisma, {
      userId,
      action: "auth.login.declined",
      category: "auth",
      source: "telegram",
      actor: "owner",
      resourceType: "session",
      result: "success",
      ip: challenge.ip,
      userAgent: challenge.userAgent ?? undefined,
    });
  }
}
