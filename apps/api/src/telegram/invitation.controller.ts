import {
  AppError,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  Public,
  RateLimiter,
} from "@mosaic/core";
import { readMiniAppSettings } from "@mosaic/instance";
import { JOIN_PAYLOAD, linkCodeOf, localeOfTelegram, type Newcomer } from "@mosaic/telegram";
import { Body, Controller, HttpCode, HttpStatus, Inject, Post, Req, Res } from "@nestjs/common";
import { z } from "zod";
import { AccountErrors } from "../accounts/accounts.errors.ts";
import { RegistrationService } from "../accounts/registration.service.ts";
import { AuthErrors } from "../auth/auth.errors.ts";
import { AUTH_SECURE_COOKIE, AuthService } from "../auth/auth.service.ts";
import { clientOf, type ClientRequest } from "../auth/client.ts";
import { sessionCookie } from "../auth/session-cookie.ts";
import { SessionOnly } from "../auth/token-scope.ts";
import type { HeaderResponse } from "../http/header-response.ts";
import { BotService } from "./bot.service.ts";

// by address on top of the limits by account: signed data of many accounts could come from one place
const ADDRESS_LIMIT = { name: "join:ip", max: 30, windowSeconds: 3600 } as const;

const BodySchema = z.object({ initData: z.string().min(1) }).meta({ id: "InvitationBody" });

const CheckSchema = z
  .object({
    /** `dead`: used up, expired or revoked */
    state: z.enum(["open", "dead"]),
  })
  .meta({ id: "InvitationCheck" });

interface Invited {
  newcomer: Newcomer;
  code: string;
}

/** Joining from the Mini App, which an invitation opens with the code as its `start_param` */
@SessionOnly()
@Public()
@Controller("auth/invitation")
export class InvitationController {
  constructor(
    private readonly auth: AuthService,
    private readonly registration: RegistrationService,
    private readonly bot: BotService,
    private readonly limiter: RateLimiter,
    @InjectPrisma() private readonly prisma: Database,
    @Inject(AUTH_SECURE_COOKIE) private readonly secure: boolean,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "checkInvitation",
    summary: "Whether the invitation the Mini App was opened with still works",
    response: CheckSchema,
    status: HttpStatus.OK,
  })
  async check(
    @Body({ schema: BodySchema }) body: z.output<typeof BodySchema>,
    @Req() request: ClientRequest,
  ): Promise<z.output<typeof CheckSchema>> {
    const { newcomer, code } = await this.invited(body.initData, request);
    const offer = await this.registration.offer(newcomer.telegramId, code);
    if (offer === "silent") throw new AppError(CommonErrors.UNAUTHENTICATED);
    return { state: offer === "offer" ? "open" : "dead" };
  }

  @Post("accept")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "acceptInvitation",
    summary: "Make an account with the invitation and sign in",
    status: HttpStatus.NO_CONTENT,
  })
  async accept(
    @Body({ schema: BodySchema }) body: z.output<typeof BodySchema>,
    @Req() request: ClientRequest,
    @Res({ passthrough: true }) response: HeaderResponse,
  ): Promise<void> {
    const { newcomer, code } = await this.invited(body.initData, request);
    const client = clientOf(request);
    const outcome = await this.registration.accept(newcomer, code, {
      source: "miniapp",
      ...client,
    });
    if (outcome === "dead") throw new AppError(AccountErrors.INVITE_INVALID);
    const session =
      outcome === "joined" ? await this.auth.signInFromMiniApp(newcomer.telegramId, client) : null;
    if (!session) throw new AppError(CommonErrors.UNAUTHENTICATED);
    await this.bot.applyMenu();
    await this.bot.refreshCommandsOf(newcomer.telegramId);
    response.setHeader("Set-Cookie", sessionCookie(session.token, session.expiresAt, this.secure));
  }

  /** who asks and with which invitation, both from data Telegram signed */
  private async invited(initData: string, request: ClientRequest): Promise<Invited> {
    const hit = await this.limiter.hit(ADDRESS_LIMIT, clientOf(request).ip ?? "unknown");
    if (!hit.allowed) {
      throw new AppError(CommonErrors.RATE_LIMITED, {
        params: { retryAfterSeconds: hit.retryAfterSeconds },
      });
    }
    const verified = this.auth.verifyInitData(initData);
    const code =
      verified?.ok === true && verified.startParam !== null
        ? linkCodeOf(verified.startParam, JOIN_PAYLOAD)
        : null;
    if (verified?.ok !== true || code === null) throw new AppError(CommonErrors.UNAUTHENTICATED);
    if (!(await readMiniAppSettings(this.prisma)).enabled)
      throw new AppError(AuthErrors.MINI_APP_DISABLED);
    const { user } = verified;
    return {
      code,
      newcomer: {
        telegramId: BigInt(user.id),
        username: user.username ?? null,
        name: [user.first_name, user.last_name].filter(Boolean).join(" "),
        language: localeOfTelegram(user.language_code),
      },
    };
  }
}
