import {
  AppError,
  type Database,
  hashToken,
  InjectPrisma,
  newTotpSecret,
  otpauthUrl,
  RateLimiter,
  runAsSystem,
  SecretBox,
  verifyTotp,
} from "@mosaic/core";
import { Injectable } from "@nestjs/common";
import { AuthErrors } from "../auth/auth.errors.ts";
import type { SecurityStatusSchema } from "./security.schemas.ts";
import type { z } from "zod";

const STEP_UP_MINUTES = 10;
const RECOVERY_CODES = 10;
const ATTEMPTS = { name: "totp:attempt", max: 5, windowSeconds: 600 } as const;
const ISSUER = "MosaicOne";

/** `abcde-fghij`, no look-alike characters */
const newRecoveryCode = (): string => {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  const letters = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
  return `${letters.slice(0, 5)}-${letters.slice(5)}`;
};

const normalizeRecovery = (code: string): string => code.trim().toLowerCase();

export type SecurityStatus = z.output<typeof SecurityStatusSchema>;

@Injectable()
export class SecurityService {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly box: SecretBox,
    private readonly limiter: RateLimiter,
  ) {}

  async status(userId: string, sessionId: string): Promise<SecurityStatus> {
    return runAsSystem(async () => {
      const [user, session, left] = await Promise.all([
        this.prisma.user.findUniqueOrThrow({ where: { id: userId } }),
        this.prisma.session.findUnique({ where: { id: sessionId } }),
        this.prisma.recoveryCode.count({ where: { userId, usedAt: null } }),
      ]);
      const open = session?.stepUpUntil && session.stepUpUntil.getTime() > Date.now();
      return {
        totpEnabled: user.totpEnabledAt !== null,
        recoveryCodesLeft: left,
        stepUpUntil: open ? session.stepUpUntil : null,
      };
    });
  }

  /** the secret counts only after a code confirms it */
  async startSetup(userId: string): Promise<{ secret: string; otpauthUrl: string }> {
    return runAsSystem(async () => {
      const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
      if (user.totpEnabledAt) throw new AppError(AuthErrors.TOTP_ALREADY_ENABLED);
      const secret = newTotpSecret();
      await this.prisma.user.update({
        where: { id: userId },
        data: { totpPending: this.box.seal(secret) },
      });
      return { secret, otpauthUrl: otpauthUrl(secret, "owner", ISSUER) };
    });
  }

  /** the recovery codes are returned only once */
  async enable(userId: string, sessionId: string, code: string): Promise<string[]> {
    await this.throttle(userId);
    return runAsSystem(async () => {
      const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
      if (user.totpEnabledAt) throw new AppError(AuthErrors.TOTP_ALREADY_ENABLED);
      if (!user.totpPending) throw new AppError(AuthErrors.TOTP_NOT_SET_UP);
      const secret = this.box.open(user.totpPending).plain;
      const step = verifyTotp(secret, code, new Date());
      if (step === null) throw new AppError(AuthErrors.TOTP_CODE_INVALID);
      const codes = Array.from({ length: RECOVERY_CODES }, newRecoveryCode);
      await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: userId },
          data: {
            totpSecret: user.totpPending,
            totpPending: null,
            totpEnabledAt: new Date(),
            totpLastStep: step,
          },
        }),
        this.prisma.recoveryCode.deleteMany({ where: { userId } }),
        this.prisma.recoveryCode.createMany({
          data: codes.map((item) => ({ userId, codeHash: hashToken(normalizeRecovery(item)) })),
        }),
      ]);
      await this.openStepUp(sessionId);
      await this.limiter.reset(ATTEMPTS, userId);
      return codes;
    });
  }

  /** a used recovery code is spent */
  async stepUp(
    userId: string,
    sessionId: string,
    proof: { code?: string | undefined; recoveryCode?: string | undefined },
  ): Promise<Date> {
    await this.throttle(userId);
    return runAsSystem(async () => {
      const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
      if (!user.totpEnabledAt || !user.totpSecret) throw new AppError(AuthErrors.TOTP_NOT_SET_UP);
      if (proof.code !== undefined) {
        const step = verifyTotp(
          this.box.open(user.totpSecret).plain,
          proof.code,
          new Date(),
          user.totpLastStep,
        );
        if (step === null) throw new AppError(AuthErrors.TOTP_CODE_INVALID);
        // updateMany with the old step so two parallel requests cannot both spend one code
        const taken = await this.prisma.user.updateMany({
          where: { id: userId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
          data: { totpLastStep: step },
        });
        if (taken.count === 0) throw new AppError(AuthErrors.TOTP_CODE_INVALID);
      } else if (proof.recoveryCode !== undefined) {
        const spent = await this.prisma.recoveryCode.updateMany({
          where: {
            userId,
            codeHash: hashToken(normalizeRecovery(proof.recoveryCode)),
            usedAt: null,
          },
          data: { usedAt: new Date() },
        });
        if (spent.count === 0) throw new AppError(AuthErrors.TOTP_CODE_INVALID);
      } else {
        throw new AppError(AuthErrors.TOTP_CODE_INVALID);
      }
      const until = await this.openStepUp(sessionId);
      // only wrong codes count against the limit
      await this.limiter.reset(ATTEMPTS, userId);
      return until;
    });
  }

  async disable(userId: string): Promise<void> {
    await runAsSystem(() =>
      this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: userId },
          data: { totpSecret: null, totpPending: null, totpEnabledAt: null, totpLastStep: null },
        }),
        this.prisma.recoveryCode.deleteMany({ where: { userId } }),
      ]),
    );
  }

  async regenerateRecoveryCodes(userId: string): Promise<string[]> {
    const user = await runAsSystem(() =>
      this.prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    );
    // recovery codes stand in for the factor, so there are none without it
    if (!user.totpEnabledAt) throw new AppError(AuthErrors.TOTP_NOT_SET_UP);
    const codes = Array.from({ length: RECOVERY_CODES }, newRecoveryCode);
    await runAsSystem(() =>
      this.prisma.$transaction([
        this.prisma.recoveryCode.deleteMany({ where: { userId } }),
        this.prisma.recoveryCode.createMany({
          data: codes.map((item) => ({ userId, codeHash: hashToken(normalizeRecovery(item)) })),
        }),
      ]),
    );
    return codes;
  }

  /** always open without the second factor */
  async isStepUpOpen(userId: string, sessionId: string): Promise<boolean> {
    const status = await this.status(userId, sessionId);
    return !status.totpEnabled || status.stepUpUntil !== null;
  }

  private async openStepUp(sessionId: string): Promise<Date> {
    const until = new Date(Date.now() + STEP_UP_MINUTES * 60_000);
    await this.prisma.session.update({ where: { id: sessionId }, data: { stepUpUntil: until } });
    return until;
  }

  private async throttle(userId: string): Promise<void> {
    const hit = await this.limiter.hit(ATTEMPTS, userId);
    if (!hit.allowed) throw new AppError(AuthErrors.TOTP_TOO_MANY_ATTEMPTS);
  }
}
