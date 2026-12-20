import { AdminOnly, Audit, Endpoint, RequestContext } from "@mosaic/core";
import { BOT_TOKEN_PATTERN, TELEGRAM_MODES } from "@mosaic/instance";
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Post, Put } from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { StepUp } from "../security/step-up.decorator.ts";
import { TelegramSettingsService } from "./settings.service.ts";

const ModeSchema = z.enum(TELEGRAM_MODES).meta({ id: "TelegramMode" });

const FaultSchema = z
  .object({
    at: z.date(),
    where: z.string().describe("start, webhook, polling, update or menu"),
    code: z.string(),
    detail: z.string(),
  })
  .meta({ id: "TelegramFault" });

const MiniAppSchema = z
  .object({
    enabled: z.boolean(),
    url: z.string().nullable().describe("The owner's own address; null means the default one"),
    defaultUrl: z.string(),
    effectiveUrl: z.string(),
    buttons: z.boolean().describe("Whether the bot offers web_app buttons right now"),
    menuButton: z.boolean(),
    menuLabel: z.string(),
  })
  .meta({ id: "TelegramMiniApp" });

const ConnectionSchema = z
  .object({
    botId: z.string().nullable(),
    tokenSource: z.enum(["settings", "env", "none"]),
    tokenUnreadable: z.boolean(),
    environmentToken: z.boolean(),
    mode: ModeSchema,
    modeSource: z.enum(["settings", "env"]),
    receiving: z.boolean().describe("Polling runs or the webhook is set"),
    webhookPossible: z.boolean(),
    lastError: FaultSchema.nullable(),
    miniApp: MiniAppSchema,
    ownerTelegramId: z.string(),
    commands: z.array(z.object({ command: z.string(), description: z.string() })),
  })
  .meta({ id: "TelegramConnection" });

const ProfileSchema = z
  .object({
    identity: z.object({ username: z.string(), name: z.string() }).nullable(),
    avatar: z.string().nullable().describe("A data URL; the token never reaches the browser"),
    error: z.string().nullable(),
  })
  .meta({ id: "TelegramProfile" });

const CheckSchema = z
  .object({
    ok: z.boolean(),
    error: z.string().nullable(),
    detail: z.string().nullable(),
    webhook: z
      .object({
        url: z.string(),
        expected: z.string(),
        matches: z.boolean(),
        pendingUpdates: z.number().int(),
        lastError: z.string().nullable(),
        lastErrorAt: z.date().nullable(),
      })
      .nullable(),
  })
  .meta({ id: "TelegramCheck" });

const TokenBodySchema = z
  .object({ token: z.string().trim().regex(BOT_TOKEN_PATTERN).max(200) })
  .meta({ id: "TelegramToken" });

const ModeBodySchema = z
  .object({ mode: ModeSchema.nullable().describe("null returns to TELEGRAM_MODE") })
  .meta({ id: "TelegramModeChoice" });

const MiniAppBodySchema = z
  .object({
    enabled: z.boolean(),
    menuButton: z.boolean(),
    menuLabel: z.string().trim().min(1).max(40),
  })
  .meta({ id: "TelegramMiniAppChoice" });

const MiniAppUrlBodySchema = z
  .object({ url: z.string().max(512).nullable().describe("null returns to the default address") })
  .meta({ id: "TelegramMiniAppUrl" });

const MiniAppCheckSchema = z
  .object({
    url: z.string(),
    reachable: z.boolean(),
    status: z.number().int().nullable(),
    reason: z.enum(["not_https", "refused", "network"]).nullable(),
  })
  .meta({ id: "TelegramMiniAppCheck" });

const StrangersSchema = z
  .object({
    items: z.array(
      z.object({
        telegramId: z.string(),
        username: z.string().nullable(),
        name: z.string(),
        attempts: z.number().int(),
        firstSeenAt: z.date(),
        lastSeenAt: z.date(),
      }),
    ),
  })
  .meta({ id: "TelegramStrangers" });

const ReachSchema = z
  .object({
    blockedSince: z
      .date()
      .nullable()
      .describe(
        "Since when the bot cannot write to the owner; null while it can or while it is off",
      ),
    botUsername: z.string().nullable().describe("Named only while blocked, to open the chat"),
  })
  .meta({ id: "TelegramReach" });

const AUDIT = { category: "settings", resourceType: "telegram" } as const;

@SessionOnly()
@Controller("telegram")
export class TelegramSettingsController {
  constructor(private readonly settings: TelegramSettingsService) {}

  private async view(): Promise<z.output<typeof ConnectionSchema>> {
    return this.settings.view(await this.settings.ownerLocale());
  }

  @AdminOnly()
  @Get("connection")
  @Endpoint({
    operationId: "getTelegramConnection",
    summary: "How the bot and the Mini App are set up; never the token",
    response: ConnectionSchema,
  })
  connection(): Promise<z.output<typeof ConnectionSchema>> {
    return this.view();
  }

  @Get("reach")
  @Endpoint({
    operationId: "getTelegramReach",
    summary: "Whether the owner has the bot blocked",
    response: ReachSchema,
  })
  reach(): Promise<z.output<typeof ReachSchema>> {
    return this.settings.reach();
  }

  @AdminOnly()
  @Get("profile")
  @Endpoint({
    operationId: "getTelegramProfile",
    summary: "The name and the picture of the bot, asked from Telegram",
    response: ProfileSchema,
  })
  profile(): Promise<z.output<typeof ProfileSchema>> {
    return this.settings.profile();
  }

  @AdminOnly()
  @Audit({ action: "telegram.check", ...AUDIT })
  @Post("check")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "checkTelegram",
    summary: "Ask Telegram whether the bot and its webhook work",
    response: CheckSchema,
  })
  check(): Promise<z.output<typeof CheckSchema>> {
    return this.settings.check();
  }

  @AdminOnly()
  @Audit({ action: "telegram.token.set", ...AUDIT })
  @StepUp()
  @Put("token")
  @Endpoint({
    operationId: "setTelegramToken",
    summary:
      "Replace the bot token; it is checked with Telegram, sealed and applied without a restart",
    response: ConnectionSchema,
  })
  async setToken(
    @Body({ schema: TokenBodySchema }) body: z.output<typeof TokenBodySchema>,
  ): Promise<z.output<typeof ConnectionSchema>> {
    const bot = await this.settings.setToken(body.token);
    RequestContext.auditNote({ details: { botId: bot.id, username: bot.username } });
    return this.view();
  }

  @AdminOnly()
  @Audit({ action: "telegram.token.drop", ...AUDIT })
  @StepUp()
  @Delete("token")
  @Endpoint({
    operationId: "dropTelegramToken",
    summary: "Forget the stored token and fall back to the environment",
    response: ConnectionSchema,
  })
  async dropToken(): Promise<z.output<typeof ConnectionSchema>> {
    await this.settings.dropToken();
    return this.view();
  }

  @AdminOnly()
  @Audit({ action: "telegram.mode", ...AUDIT })
  @StepUp()
  @Put("mode")
  @Endpoint({
    operationId: "setTelegramMode",
    summary: "Webhook, polling or off",
    response: ConnectionSchema,
  })
  async setMode(
    @Body({ schema: ModeBodySchema }) body: z.output<typeof ModeBodySchema>,
  ): Promise<z.output<typeof ConnectionSchema>> {
    RequestContext.auditNote({ details: { mode: body.mode } });
    await this.settings.setMode(body.mode);
    return this.view();
  }

  @AdminOnly()
  @Audit({ action: "telegram.reconnect", ...AUDIT })
  @Post("reconnect")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "reconnectTelegram",
    summary: "Start the bot again with the stored settings",
    response: ConnectionSchema,
  })
  async reconnect(): Promise<z.output<typeof ConnectionSchema>> {
    await this.settings.reconnect();
    return this.view();
  }

  @AdminOnly()
  @Audit({ action: "telegram.miniapp", ...AUDIT })
  @Put("mini-app")
  @Endpoint({
    operationId: "setTelegramMiniApp",
    summary: "Switch the Mini App and its menu button; switching off ends the sessions it opened",
    response: ConnectionSchema,
  })
  async setMiniApp(
    @Body({ schema: MiniAppBodySchema }) body: z.output<typeof MiniAppBodySchema>,
  ): Promise<z.output<typeof ConnectionSchema>> {
    const { endedSessions } = await this.settings.setMiniApp(body);
    RequestContext.auditNote({ details: { ...body, endedSessions } });
    return this.view();
  }

  @AdminOnly()
  @Audit({ action: "telegram.miniapp.url", ...AUDIT })
  @StepUp()
  @Put("mini-app/url")
  @Endpoint({
    operationId: "setTelegramMiniAppUrl",
    summary: "Change the address the Mini App opens; it is a place the owner signs in from",
    response: ConnectionSchema,
  })
  async setMiniAppUrl(
    @Body({ schema: MiniAppUrlBodySchema }) body: z.output<typeof MiniAppUrlBodySchema>,
  ): Promise<z.output<typeof ConnectionSchema>> {
    const change = await this.settings.setMiniAppUrl(body.url);
    RequestContext.auditNote({
      changes: [{ field: "url", from: change.before, to: change.after }],
    });
    return this.view();
  }

  @AdminOnly()
  @Audit({ action: "telegram.miniapp.check", ...AUDIT })
  @Post("mini-app/check")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "checkTelegramMiniApp",
    summary: "Whether the address of the Mini App answers",
    response: MiniAppCheckSchema,
  })
  checkMiniApp(): Promise<z.output<typeof MiniAppCheckSchema>> {
    return this.settings.checkMiniApp();
  }

  @AdminOnly()
  @Get("strangers")
  @Endpoint({
    operationId: "listTelegramStrangers",
    summary: "People other than the owner who wrote to the bot; never what they wrote",
    response: StrangersSchema,
  })
  async strangers(): Promise<z.output<typeof StrangersSchema>> {
    return { items: await this.settings.strangers() };
  }

  @AdminOnly()
  @Audit({ action: "telegram.strangers.clear", ...AUDIT })
  @Delete("strangers")
  @Endpoint({
    operationId: "clearTelegramStrangers",
    summary: "Forget the list of strangers",
    response: StrangersSchema,
  })
  async clearStrangers(): Promise<z.output<typeof StrangersSchema>> {
    RequestContext.auditNote({ details: { removed: await this.settings.clearStrangers() } });
    return { items: [] };
  }
}
