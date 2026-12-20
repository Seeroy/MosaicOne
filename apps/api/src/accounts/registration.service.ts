import {
  cleanName,
  type Database,
  hashToken,
  InjectPrisma,
  isUniqueViolation,
  parseRights,
  RateLimiter,
  runAsSystem,
} from "@mosaic/core";
import { readRegistrationMode } from "@mosaic/instance";
import type { JoinOffer, JoinOutcome, Newcomer } from "@mosaic/telegram";
import { Injectable, Logger } from "@nestjs/common";
import { announceJoin, type Joined, type JoinOrigin } from "./join-notices.ts";

// a code cannot be guessed, the limits keep a stranger from making the hub work or answer at will
const CHECK_LIMIT = { name: "join:check", max: 10, windowSeconds: 3600 } as const;
const ACCEPT_LIMIT = { name: "join:accept", max: 10, windowSeconds: 3600 } as const;

const MAX_NAME = 120;

type Standing = "none" | "active" | "blocked";

/** The only place an account is made (ADR-0076). The Telegram id always comes from a signed source */
@Injectable()
export class RegistrationService {
  private readonly logger = new Logger("Registration");

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly limiter: RateLimiter,
  ) {}

  /** What somebody without an account may be told about an invitation they opened */
  async offer(telegramId: bigint, code: string): Promise<JoinOffer> {
    if (!(await this.limiter.hit(CHECK_LIMIT, telegramId.toString())).allowed) return "silent";
    if ((await readRegistrationMode(this.prisma)) === "closed") return "silent";
    if ((await this.standing(telegramId)) !== "none") return "silent";
    const now = new Date();
    const invite = await runAsSystem(() =>
      this.prisma.invite.findUnique({ where: { codeHash: hashToken(code) } }),
    );
    const usable =
      invite !== null &&
      invite.revokedAt === null &&
      invite.expiresAt > now &&
      invite.uses < invite.maxUses;
    return usable ? "offer" : "dead";
  }

  async accept(newcomer: Newcomer, code: string, origin: JoinOrigin): Promise<JoinOutcome> {
    const { telegramId } = newcomer;
    if (!(await this.limiter.hit(ACCEPT_LIMIT, telegramId.toString())).allowed) return "silent";
    if ((await readRegistrationMode(this.prisma)) === "closed") return "silent";
    const standing = await this.standing(telegramId);
    // pressed twice, or an account that is there already: nothing is spent
    if (standing !== "none") return standing === "active" ? "joined" : "silent";
    try {
      const joined = await this.create(newcomer, hashToken(code));
      if (!joined) return "dead";
      await announceJoin(this.prisma, joined, origin, this.logger);
      return "joined";
    } catch (error: unknown) {
      // the same person accepted at the same moment elsewhere; the use of this attempt was rolled back
      if (isUniqueViolation(error)) return "joined";
      throw error;
    }
  }

  private async standing(telegramId: bigint): Promise<Standing> {
    const user = await runAsSystem(() =>
      this.prisma.user.findUnique({ where: { telegramId }, select: { blockedAt: true } }),
    );
    if (!user) return "none";
    return user.blockedAt ? "blocked" : "active";
  }

  /** one use of the invitation and the account it pays for, or neither */
  private create(newcomer: Newcomer, codeHash: string): Promise<Joined | null> {
    const { telegramId } = newcomer;
    return runAsSystem(() =>
      this.prisma.$transaction(async (tx) => {
        const [invite] = await tx.$queryRaw<
          Array<{ id: string; label: string; createdBy: string; rights: unknown }>
        >`
          UPDATE invite SET uses = uses + 1
          WHERE code_hash = ${codeHash} AND revoked_at IS NULL AND expires_at > ${new Date()}
            AND uses < max_uses
          RETURNING id, label, user_id AS "createdBy", rights`;
        if (!invite) return null;
        const user = await tx.user.create({
          data: {
            telegramId,
            role: "user",
            language: newcomer.language,
            displayName: cleanName(newcomer.name, MAX_NAME) || null,
            username: newcomer.username,
            inviteId: invite.id,
          },
          select: { id: true },
        });
        await tx.accountRights.create({
          data: { userId: user.id, rights: parseRights(invite.rights) },
        });
        await tx.telegramStranger.deleteMany({ where: { telegramId } });
        return { userId: user.id, newcomer, invite };
      }),
    );
  }
}
