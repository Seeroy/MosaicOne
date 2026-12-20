import { createStrictEndpointGuard } from "@mosaic/ai";
import { AppError, type Database, InjectPrisma, RequestContext, SecretBox } from "@mosaic/core";
import type { Locale } from "@mosaic/i18n";
import {
  clearStrangers,
  clearTelegramFault,
  defaultMiniAppUrl,
  listStrangers,
  liveMiniAppUrl,
  type MiniAppSettings,
  parseMiniAppUrl,
  readBotBlocked,
  readMiniAppSettings,
  readTelegramFault,
  type TelegramMode,
  withoutBotToken,
  writeBotMode,
  writeBotToken,
  writeMiniAppSettings,
} from "@mosaic/instance";
import { Inject, Injectable } from "@nestjs/common";
import { AuthService } from "../auth/auth.service.ts";
import { TELEGRAM_OPTIONS, type TelegramOptions, webhookUrl } from "./bot-options.ts";
import { BotService } from "./bot.service.ts";
import { TelegramChatService } from "./chat.service.ts";
import { TelegramErrors, telegramFailureCode } from "./telegram.errors.ts";

const CHECK_TIMEOUT_MS = 8000;

@Injectable()
export class TelegramSettingsService {
  private readonly box: SecretBox;

  constructor(
    @Inject(TELEGRAM_OPTIONS) private readonly options: TelegramOptions,
    @InjectPrisma() private readonly prisma: Database,
    private readonly bot: BotService,
    private readonly auth: AuthService,
    private readonly chat: TelegramChatService,
  ) {
    this.box = new SecretBox(options.secret);
  }

  private miniApp(settings: MiniAppSettings) {
    const defaultUrl = defaultMiniAppUrl(this.options.publicUrl);
    return {
      ...settings,
      defaultUrl,
      effectiveUrl: settings.url ?? defaultUrl,
      /** whether the bot offers web_app buttons right now */
      buttons: liveMiniAppUrl(settings, this.options.publicUrl) !== null,
    };
  }

  async view(locale: Locale) {
    const connection = await this.bot.connection();
    const fault = await readTelegramFault(this.prisma);
    return {
      // the part of a token before the colon is the public id of the bot, the secret follows it
      botId: connection.token?.split(":")[0] ?? null,
      tokenSource: connection.tokenSource,
      tokenUnreadable: connection.unreadable,
      environmentToken: this.options.token !== undefined,
      mode: connection.mode,
      modeSource: connection.modeSource,
      receiving: this.bot.receiving,
      webhookPossible: webhookUrl(this.options.publicUrl).startsWith("https://"),
      lastError: fault,
      miniApp: this.miniApp(await readMiniAppSettings(this.prisma)),
      ownerTelegramId: String((await this.auth.administrator()).telegramId),
      commands: (this.bot.mosaic?.commands(locale) ?? []).map((entry) => ({ ...entry })),
    };
  }

  private async token(): Promise<string> {
    const { token } = await this.bot.connection();
    if (token === undefined) throw new AppError(TelegramErrors.TELEGRAM_BOT_OFF);
    return token;
  }

  async reach() {
    const since = await readBotBlocked(this.prisma, RequestContext.userId());
    const { token, mode } = await this.bot.connection();
    if (since === null || token === undefined || mode === "off")
      return { blockedSince: null, botUsername: null };
    const identity = await this.bot.probe(token).identity();
    return { blockedSince: since, botUsername: identity.ok ? identity.value.username : null };
  }

  /** The name and the picture of the bot, asked from Telegram every time */
  async profile() {
    const { token } = await this.bot.connection();
    if (token === undefined) return { identity: null, avatar: null, error: null };
    const probe = this.bot.probe(token);
    const identity = await probe.identity();
    if (!identity.ok)
      return { identity: null, avatar: null, error: telegramFailureCode(identity.reason) };
    const photo = await probe.avatar(identity.value.id);
    return {
      identity: { username: identity.value.username, name: identity.value.name },
      avatar:
        photo.ok && photo.value
          ? `data:image/jpeg;base64,${Buffer.from(photo.value).toString("base64")}`
          : null,
      error: null,
    };
  }

  async check() {
    const connection = await this.bot.connection();
    const probe = this.bot.probe(await this.token());
    const identity = await probe.identity();
    if (!identity.ok)
      return {
        ok: false,
        error: telegramFailureCode(identity.reason),
        detail: withoutBotToken(identity.detail),
        webhook: null,
      };
    const info = await probe.webhook();
    if (!info.ok)
      return {
        ok: false,
        error: telegramFailureCode(info.reason),
        detail: withoutBotToken(info.detail),
        webhook: null,
      };
    const expected = connection.mode === "webhook" ? webhookUrl(this.options.publicUrl) : "";
    const matches = info.value.url === expected;
    const error =
      connection.mode === "off"
        ? TelegramErrors.TELEGRAM_BOT_OFF
        : connection.mode === "webhook" && !expected.startsWith("https://")
          ? TelegramErrors.TELEGRAM_WEBHOOK_NEEDS_HTTPS
          : null;
    return {
      ok: error === null && matches,
      error,
      detail: null,
      webhook: {
        url: info.value.url,
        expected,
        matches,
        pendingUpdates: info.value.pendingUpdates,
        lastError: info.value.lastError === null ? null : withoutBotToken(info.value.lastError),
        lastErrorAt: info.value.lastErrorAt,
      },
    };
  }

  /** Stores a token only after Telegram recognised it, so a typo cannot take the working bot down */
  async setToken(token: string) {
    const identity = await this.bot.probe(token).identity();
    if (!identity.ok) throw new AppError(telegramFailureCode(identity.reason));
    await writeBotToken(this.prisma, this.box, token);
    await this.bot.reload();
    return identity.value;
  }

  async dropToken(): Promise<void> {
    await writeBotToken(this.prisma, this.box, null);
    await clearTelegramFault(this.prisma);
    await this.bot.reload();
  }

  async setMode(mode: TelegramMode | null): Promise<void> {
    if (mode === "webhook" && !webhookUrl(this.options.publicUrl).startsWith("https://"))
      throw new AppError(TelegramErrors.TELEGRAM_WEBHOOK_NEEDS_HTTPS);
    await writeBotMode(this.prisma, mode);
    await this.bot.reload();
  }

  async reconnect(): Promise<void> {
    await this.bot.reload();
  }

  /** Switching the Mini App off also ends the sessions it opened */
  async setMiniApp(change: Pick<MiniAppSettings, "enabled" | "menuButton" | "menuLabel">) {
    await writeMiniAppSettings(this.prisma, change);
    const endedSessions = change.enabled ? 0 : await this.auth.revokeMiniAppSessions();
    await this.bot.applyMenu();
    return { endedSessions };
  }

  async setMiniAppUrl(raw: string | null) {
    const url = raw === null ? null : parseMiniAppUrl(raw);
    if (raw !== null && url === null)
      throw new AppError(TelegramErrors.TELEGRAM_MINIAPP_URL_INVALID, {
        errors: [
          { path: "url", message: "an https address without a user name, query or fragment" },
        ],
      });
    const before = (await readMiniAppSettings(this.prisma)).url;
    await writeMiniAppSettings(this.prisma, { url });
    await this.bot.applyMenu();
    return { before, after: url };
  }

  /** Whether the address answers; only the status leaves this method, never the page */
  async checkMiniApp() {
    const url = this.miniApp(await readMiniAppSettings(this.prisma)).effectiveUrl;
    if (!url.startsWith("https://"))
      return { url, reachable: false, status: null, reason: "not_https" as const };
    try {
      const response = await createStrictEndpointGuard(this.options.guard).guardedFetch(url, {
        signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
      });
      await response.body?.cancel();
      return { url, reachable: response.ok, status: response.status, reason: null };
    } catch (error: unknown) {
      const refused = error instanceof Error && error.name === "EndpointRejectedError";
      return {
        url,
        reachable: false,
        status: null,
        reason: refused ? ("refused" as const) : ("network" as const),
      };
    }
  }

  async strangers() {
    const rows = await listStrangers(this.prisma);
    return rows.map((row) => ({
      telegramId: String(row.telegramId),
      username: row.username,
      name: row.name,
      attempts: row.attempts,
      firstSeenAt: row.firstSeenAt,
      lastSeenAt: row.lastSeenAt,
    }));
  }

  clearStrangers(): Promise<number> {
    return clearStrangers(this.prisma);
  }

  /** The language of the administrator, for the list of commands */
  async ownerLocale(): Promise<Locale> {
    return this.chat.localeOf((await this.auth.administrator()).telegramId);
  }
}
