import { AppError, CommonErrors, Endpoint, Public, RequestContext } from "@mosaic/core";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import { z } from "zod";
import { AUTH_SECURE_COOKIE, AuthService } from "./auth.service.ts";
import { clientOf, type ClientRequest } from "./client.ts";
import { clearedSessionCookie, sessionCookie } from "./session-cookie.ts";
import { SessionOnly } from "./token-scope.ts";
import type { HeaderResponse } from "../http/header-response.ts";

const ChallengeSchema = z
  .object({
    id: z.uuid(),
    /** shown by the browser only; the person types it to the bot */
    code: z.string(),
    /** proves the polling browser is the one that asked; keep it in memory only */
    secret: z.string(),
    expiresAt: z.date(),
    /** opens the bot with this request; null while the bot is off or cannot be reached */
    link: z.string().nullable(),
  })
  .meta({ id: "LoginChallenge" });

const MiniAppBodySchema = z
  .object({ initData: z.string().min(1) })
  .meta({ id: "MiniAppSignInBody" });

const PollBodySchema = z
  .object({ secret: z.string().min(1) })
  .meta({ id: "PollLoginChallengeBody" });

const PollResultSchema = z
  .object({
    /** `opened`: the link was opened in the bot, which waits for the code */
    status: z.enum(["pending", "opened", "confirmed"]),
  })
  .meta({ id: "LoginChallengeStatus" });

const SessionSchema = z
  .object({
    id: z.uuid(),
    method: z.enum(["telegram", "miniapp"]),
    ip: z.string().nullable(),
    userAgent: z.string().nullable(),
    lastSeenAt: z.date(),
    expiresAt: z.date(),
    current: z.boolean(),
  })
  .meta({ id: "Session" });

const AccountSchema = z
  .object({
    /** the Telegram account that signs in; a number too large for JSON, so a string */
    telegramId: z.string(),
    role: z.enum(["administrator", "user"]),
    /** when the account was made */
    since: z.date(),
    /** the bot is on, so sign-in can be confirmed in Telegram and the Mini App signs in by itself */
    bot: z.boolean(),
    /** the bot is on and the Mini App is allowed */
    miniApp: z.boolean(),
  })
  .meta({ id: "Account" });

const SessionListSchema = z
  .object({ sessions: z.array(SessionSchema) })
  .meta({ id: "SessionList" });

const CurrentSessionSchema = z
  .object({ userId: z.uuid(), sessionId: z.uuid() })
  .meta({ id: "CurrentSession" });

const EndedSchema = z.object({ ended: z.number().int() }).meta({ id: "EndedSessions" });

@SessionOnly()
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(AUTH_SECURE_COOKIE) private readonly secure: boolean,
  ) {}

  @Public()
  @Post("challenges")
  @Endpoint({
    operationId: "createLoginChallenge",
    summary: "Ask to sign in; the request is confirmed by its code typed to the bot",
    response: ChallengeSchema,
  })
  create(@Req() request: ClientRequest): Promise<z.output<typeof ChallengeSchema>> {
    return this.auth.createChallenge(clientOf(request));
  }

  @Public()
  @Post("challenges/:id/poll")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "pollLoginChallenge",
    summary:
      "Check whether the request was confirmed; the first poll after that sets the session cookie",
    status: HttpStatus.OK,
    response: PollResultSchema,
  })
  async poll(
    @Param("id", { schema: z.uuid() }) id: string,
    @Body({ schema: PollBodySchema }) body: z.output<typeof PollBodySchema>,
    @Req() request: ClientRequest,
    @Res({ passthrough: true }) response: HeaderResponse,
  ): Promise<z.output<typeof PollResultSchema>> {
    const result = await this.auth.pollChallenge(id, body.secret, clientOf(request));
    if (result.status === "confirmed") {
      response.setHeader("Set-Cookie", sessionCookie(result.token, result.expiresAt, this.secure));
    }
    return { status: result.status };
  }

  @Public()
  @Post("telegram-app")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "signInFromMiniApp",
    summary: "Sign in from the Telegram Mini App with signed initData",
    status: HttpStatus.NO_CONTENT,
  })
  async miniApp(
    @Body({ schema: MiniAppBodySchema }) body: z.output<typeof MiniAppBodySchema>,
    @Req() request: ClientRequest,
    @Res({ passthrough: true }) response: HeaderResponse,
  ): Promise<void> {
    const client = clientOf(request);
    await this.auth.limitMiniApp(client);
    const verified = this.auth.verifyInitData(body.initData);
    const session =
      verified?.ok === true
        ? await this.auth.signInFromMiniApp(BigInt(verified.user.id), client, body.initData)
        : null;
    // the same answer for a bad signature, an old one and a stranger
    if (!session) throw new AppError(CommonErrors.UNAUTHENTICATED);
    if (verified?.ok === true) {
      const { user } = verified;
      this.auth.noteProfile({
        telegramId: BigInt(user.id),
        firstName: user.first_name,
        lastName: user.last_name ?? null,
        username: user.username ?? null,
      });
    }
    response.setHeader("Set-Cookie", sessionCookie(session.token, session.expiresAt, this.secure));
  }

  @Get("session")
  @Endpoint({
    operationId: "getCurrentSession",
    summary: "Who is signed in",
    response: CurrentSessionSchema,
  })
  current(): z.output<typeof CurrentSessionSchema> {
    return { userId: RequestContext.userId(), sessionId: RequestContext.sessionId() };
  }

  @Get("account")
  @Endpoint({
    operationId: "getAccount",
    summary: "The signed-in account and the ways to sign in",
    response: AccountSchema,
  })
  account(): Promise<z.output<typeof AccountSchema>> {
    return this.auth.account(RequestContext.userId());
  }

  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "logout",
    summary: "End the current session",
    status: HttpStatus.NO_CONTENT,
  })
  async logout(@Res({ passthrough: true }) response: HeaderResponse): Promise<void> {
    await this.auth.endSession(RequestContext.userId(), RequestContext.sessionId());
    response.setHeader("Set-Cookie", clearedSessionCookie(this.secure));
  }

  @Get("sessions")
  @Endpoint({
    operationId: "listSessions",
    summary: "Active sessions of the owner",
    response: SessionListSchema,
  })
  async sessions(): Promise<z.output<typeof SessionListSchema>> {
    const rows = await this.auth.listSessions(RequestContext.userId());
    const currentId = RequestContext.sessionId();
    return {
      sessions: rows.map((row) => ({
        id: row.id,
        method: row.method,
        ip: row.ip,
        userAgent: row.userAgent,
        lastSeenAt: row.lastSeenAt,
        expiresAt: row.expiresAt,
        current: row.id === currentId,
      })),
    };
  }

  @Post("sessions/end-others")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "endOtherSessions",
    summary: "End every session except the current one",
    status: HttpStatus.OK,
    response: EndedSchema,
  })
  async endOthers(): Promise<z.output<typeof EndedSchema>> {
    return {
      ended: await this.auth.endOtherSessions(RequestContext.userId(), RequestContext.sessionId()),
    };
  }

  @Delete("sessions/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "endSession",
    summary: "End one session",
    status: HttpStatus.NO_CONTENT,
  })
  async end(@Param("id", { schema: z.uuid() }) id: string): Promise<void> {
    await this.auth.endSession(RequestContext.userId(), id);
  }
}
