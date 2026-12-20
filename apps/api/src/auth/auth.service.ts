import {
  AppError,
  CommonErrors,
  type Database,
  hashToken,
  InjectPrisma,
  InjectRedis,
  loadModuleScope,
  newToken,
  RateLimiter,
  requireRight,
  type RightSwitch,
  runAsSystem,
} from "@mosaic/core";
import type { UserRole } from "@mosaic/db";
import { readMiniAppSettings } from "@mosaic/instance";
import {
  botStartLink,
  type InitDataResult,
  LOGIN_PAYLOAD,
  newLinkCode,
  type SenderProfile,
} from "@mosaic/telegram";
import { Inject, Injectable, Logger } from "@nestjs/common";
import type { Redis } from "ioredis";
import { AuthErrors } from "./auth.errors.ts";
import {
  authenticateApiToken,
  authenticateSession,
  type ClientInfo,
  type Principal,
  SESSION_TTL_MS,
} from "./principal.ts";
import { type Administrator, appointFirstAdministrator } from "./administrator.ts";
import { announceNewDevice, auditLogin, isNewDevice } from "./sign-in-notices.ts";
import { SessionRevocations } from "./session-revocations.ts";
import { MINI_APP_MAX_AGE_MS, type TelegramLink } from "./telegram-link.ts";

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const CREATE_LIMIT = { name: "login:create", max: 5, windowSeconds: 600 } as const;
const MINI_APP_LIMIT = { name: "miniapp:ip", max: 60, windowSeconds: 600 } as const;
// a ceiling for everybody together: a proxy that shows one address for all cannot lock the others out of one budget of five
const CREATE_LIMIT_ALL = { name: "login:create:all", max: 300, windowSeconds: 600 } as const;

export const OWNER_TELEGRAM_ID = Symbol("OWNER_TELEGRAM_ID");
export const AUTH_SECURE_COOKIE = Symbol("AUTH_SECURE_COOKIE");

export type PollResult =
  /** `opened`: somebody opened the link in the bot, their code is awaited */
  { status: "pending" | "opened" } | { status: "confirmed"; token: string; expiresAt: Date };

const randomCode = (): string =>
  String(crypto.getRandomValues(new Uint32Array(1))[0] ?? 0)
    .padStart(6, "0")
    .slice(-6);

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private telegram: TelegramLink | null = null;

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly limiter: RateLimiter,
    @InjectRedis() private readonly redis: Redis,
    @Inject(OWNER_TELEGRAM_ID) private readonly ownerTelegramId: bigint,
    private readonly revocations: SessionRevocations,
  ) {}

  requireRight(userId: string, right: RightSwitch): Promise<void> {
    return requireRight(this.prisma, userId, right);
  }

  /** for the request in context: what the modules hidden from its account are */
  hideModules(): Promise<void> {
    return loadModuleScope(this.prisma);
  }

  /** set by the Telegram module; without it nobody can sign in from the browser */
  attachTelegram(link: TelegramLink): void {
    this.telegram = link;
  }

  async account(
    userId: string,
  ): Promise<{ telegramId: string; role: UserRole; since: Date; bot: boolean; miniApp: boolean }> {
    const user = await runAsSystem(() =>
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { telegramId: true, role: true, createdAt: true },
      }),
    );
    if (!user) throw new AppError(CommonErrors.NOT_FOUND);
    return {
      telegramId: user.telegramId.toString(),
      role: user.role,
      since: user.createdAt,
      bot: this.telegram !== null,
      miniApp: this.telegram !== null && (await readMiniAppSettings(this.prisma)).enabled,
    };
  }

  /** the bot is off or being rebuilt */
  detachTelegram(): void {
    this.telegram = null;
  }

  /** returns how many sessions ended */
  async revokeMiniAppSessions(): Promise<number> {
    const ids = await runAsSystem(async () => {
      const open = await this.prisma.session.findMany({
        where: { method: "miniapp", revokedAt: null },
        select: { id: true },
      });
      await this.prisma.session.updateMany({
        where: { id: { in: open.map((row) => row.id) } },
        data: { revokedAt: new Date() },
      });
      return open.map((row) => row.id);
    });
    this.revocations.publish(ids);
    return ids.length;
  }

  /** a name and handle Telegram signed, handed to the profile refresh that never waits */
  noteProfile(profile: SenderProfile): void {
    this.telegram?.noteProfile(profile);
  }

  verifyInitData(raw: string): InitDataResult | null {
    return this.telegram?.verifyInitData(raw) ?? null;
  }

  /** the Mini App signs in once per launch, a flood from one address is not that */
  async limitMiniApp(client: ClientInfo): Promise<void> {
    const hit = await this.limiter.hit(MINI_APP_LIMIT, client.ip ?? "unknown");
    if (!hit.allowed) {
      throw new AppError(CommonErrors.RATE_LIMITED, {
        params: { retryAfterSeconds: hit.retryAfterSeconds },
      });
    }
  }

  /** true once per signed initData, remembered as long as the string would pass the age check */
  private async claimInitData(raw: string): Promise<boolean> {
    const params = new URLSearchParams(raw);
    const mark = `${params.get("hash") ?? ""}:${params.get("auth_date") ?? ""}`;
    const digest = new Bun.CryptoHasher("sha256").update(mark).digest("base64url");
    const ttl = Math.ceil(MINI_APP_MAX_AGE_MS / 1000) + 120;
    return (await this.redis.set(`initdata:${digest}`, "1", "EX", ttl, "NX")) === "OK";
  }

  /** The first one exists from the first start; everybody else comes by invitation (ADR-0076) */
  administrator(): Promise<Administrator> {
    return appointFirstAdministrator(this.prisma, this.ownerTelegramId, this.logger);
  }

  /** The variable stops meaning anything once there is an administrator, which is worth saying once */
  async appointOnStart(): Promise<void> {
    const admin = await this.administrator();
    if (admin.telegramId !== this.ownerTelegramId) {
      this.logger.warn("OWNER_TELEGRAM_ID differs from the administrator and is ignored");
    }
  }

  /** Belongs to nobody yet: whoever opens its link in the bot claims it (see `SignInRequests`) */
  async createChallenge(client: ClientInfo) {
    const hit = await this.limiter.hit(CREATE_LIMIT, client.ip ?? "unknown");
    // refused requests of one address do not eat the budget of everybody
    const all = hit.allowed ? await this.limiter.hit(CREATE_LIMIT_ALL, "all") : hit;
    if (!hit.allowed || !all.allowed) {
      throw new AppError(CommonErrors.RATE_LIMITED, {
        params: { retryAfterSeconds: Math.max(hit.retryAfterSeconds, all.retryAfterSeconds) },
      });
    }
    await this.administrator();
    const secret = newToken();
    const link = newLinkCode();
    const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS);
    const challenge = await runAsSystem(() =>
      this.prisma.loginChallenge.create({
        data: {
          secretHash: hashToken(secret),
          linkHash: hashToken(link),
          code: randomCode(),
          ip: client.ip,
          userAgent: client.userAgent,
          expiresAt,
        },
      }),
    );
    const bot = await this.telegram?.identity();
    if (!bot) this.logger.warn(`sign-in ${challenge.id}: the Telegram bot is off`);
    return {
      id: challenge.id,
      code: challenge.code,
      secret,
      expiresAt,
      link: bot ? botStartLink(bot.username, `${LOGIN_PAYLOAD}${link}`) : null,
    };
  }

  /** the id must already be verified from signed initData */
  /** `initData` is claimed here: the same signed string opens one session, a replay is a stranger */
  async signInFromMiniApp(
    telegramId: bigint,
    client: ClientInfo,
    initData?: string,
  ): Promise<{ token: string; expiresAt: Date } | null> {
    await this.administrator();
    // an account is never made here: a stranger with a good signature stays a stranger
    const user = await runAsSystem(() =>
      this.prisma.user.findFirst({ where: { telegramId, blockedAt: null }, select: { id: true } }),
    );
    if (!user) return null;
    // checked here, after the signature: hiding the buttons would not close the way in
    const miniApp = await readMiniAppSettings(this.prisma);
    if (!miniApp.enabled) throw new AppError(AuthErrors.MINI_APP_DISABLED);
    if (initData !== undefined && !(await this.claimInitData(initData))) return null;
    const userId = user.id;
    const newDevice = await isNewDevice(this.prisma, userId, client.userAgent);
    const token = newToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await runAsSystem(() =>
      this.prisma.session.create({
        data: {
          userId,
          tokenHash: hashToken(token),
          method: "miniapp",
          ip: client.ip,
          userAgent: client.userAgent,
          expiresAt,
        },
      }),
    );
    await auditLogin(this.prisma, userId, "miniapp", client);
    if (newDevice) await announceNewDevice(this.prisma, userId, client, this.logger);
    return { token, expiresAt };
  }

  /** The bot answers only people who exist in `user` */
  async isKnownUser(telegramId: bigint): Promise<boolean> {
    const user = await runAsSystem(() =>
      this.prisma.user.findFirst({ where: { telegramId, blockedAt: null }, select: { id: true } }),
    );
    return user !== null;
  }

  /** The browser polls with its secret; the poll that sees "confirmed" trades it for a session exactly once */
  async pollChallenge(
    challengeId: string,
    secret: string,
    client: ClientInfo,
  ): Promise<PollResult> {
    return runAsSystem(async () => {
      const challenge = await this.prisma.loginChallenge.findUnique({ where: { id: challengeId } });
      if (!challenge || challenge.secretHash !== hashToken(secret))
        throw new AppError(CommonErrors.NOT_FOUND);
      if (challenge.status === "denied") throw new AppError(AuthErrors.LOGIN_CHALLENGE_DENIED);
      if (challenge.expiresAt.getTime() < Date.now() || challenge.status === "consumed") {
        throw new AppError(AuthErrors.LOGIN_CHALLENGE_EXPIRED);
      }
      const { userId } = challenge;
      if (challenge.status === "pending") return { status: userId ? "opened" : "pending" };
      const account =
        userId &&
        (await this.prisma.user.findFirst({
          where: { id: userId, blockedAt: null },
          select: { id: true },
        }));
      if (!userId || !account) throw new AppError(AuthErrors.LOGIN_CHALLENGE_DENIED);

      // consumed by updateMany so two parallel polls cannot both get a session
      const claimed = await this.prisma.loginChallenge.updateMany({
        where: { id: challenge.id, status: "confirmed" },
        data: { status: "consumed" },
      });
      if (claimed.count === 0) throw new AppError(AuthErrors.LOGIN_CHALLENGE_EXPIRED);

      const newDevice = await isNewDevice(this.prisma, userId, client.userAgent);
      const token = newToken();
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
      await this.prisma.session.create({
        data: {
          userId,
          tokenHash: hashToken(token),
          method: "telegram",
          ip: client.ip,
          userAgent: client.userAgent,
          expiresAt,
        },
      });
      await auditLogin(this.prisma, userId, "telegram", client);
      if (newDevice) await announceNewDevice(this.prisma, userId, client, this.logger);
      return { status: "confirmed", token, expiresAt };
    });
  }

  authenticate(token: string): Promise<Principal | null> {
    return authenticateSession(this.prisma, token);
  }

  authenticateToken(token: string, ip: string | null): Promise<Principal | null> {
    return authenticateApiToken(this.prisma, token, ip);
  }

  async listSessions(userId: string) {
    return runAsSystem(() =>
      this.prisma.session.findMany({
        where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { lastSeenAt: "desc" },
      }),
    );
  }

  /** Ending someone else's session is a 404, like any foreign record */
  async endSession(userId: string, sessionId: string): Promise<void> {
    const ended = await runAsSystem(() =>
      this.prisma.session.updateMany({
        where: { id: sessionId, userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    );
    if (ended.count === 0) throw new AppError(CommonErrors.NOT_FOUND);
    this.revocations.publish([sessionId]);
  }

  async endOtherSessions(userId: string, keepSessionId: string): Promise<number> {
    const ended = await runAsSystem(() =>
      this.prisma.session.updateManyAndReturn({
        where: { userId, revokedAt: null, id: { not: keepSessionId } },
        data: { revokedAt: new Date() },
        select: { id: true },
      }),
    );
    this.revocations.publish(ended.map((row) => row.id));
    return ended.length;
  }
}
