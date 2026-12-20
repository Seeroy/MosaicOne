import { accountRefusal } from "./refusals.ts";
import {
  AppError,
  type Database,
  InjectPrisma,
  SecretBox,
  countAccountUse,
  RateLimiter,
} from "@mosaic/core";
import type { Locale } from "@mosaic/i18n";
import {
  type BotConnection,
  clearTelegramFault,
  liveMiniAppUrl,
  noteBotReach,
  noteStranger,
  noteTelegramFault,
  readMiniAppSettings,
  resolveBotConnection,
} from "@mosaic/instance";
import { ModuleManager } from "@mosaic/module-runtime";
import {
  ALLOWED_UPDATES,
  classifyTelegramError,
  createBot,
  createBotProbe,
  projectTopicGreeting,
  type MosaicBot,
  verifyInitData,
} from "@mosaic/telegram";
import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";
import type { PhotoSource } from "../accounts/profile.service.ts";
import { ProfileService } from "../accounts/profile.service.ts";
import { RegistrationService } from "../accounts/registration.service.ts";
import { AllowedOrigins } from "../auth/allowed-origins.ts";
import { AuthService } from "../auth/auth.service.ts";
import { SignInRequests } from "../auth/sign-in-requests.service.ts";
import type { BotHandle } from "../auth/telegram-link.ts";
import { asTelegramOwner, telegramOwnerOf } from "./as-owner.ts";
import {
  TELEGRAM_OPTIONS,
  type TelegramOptions,
  webhookSecret,
  webhookUrl,
} from "./bot-options.ts";
import { activeTelegramIds, ordinaryAccounts } from "./active-accounts.ts";
import { TelegramCaptureService } from "./capture.service.ts";
import { OwnerApprovals } from "./approvals.service.ts";
import { InstallQuestions } from "./install-questions.service.ts";
import { TelegramCalendarService } from "./calendar.service.ts";
import { TelegramMemoryService } from "./memory.service.ts";
import { TelegramChatService } from "./chat.service.ts";
import { TelegramDraftsService } from "./drafts.service.ts";
import { TelegramForwardsService } from "./forwards.service.ts";
import { TelegramModuleCommands } from "./module-commands.service.ts";
import { TelegramAsks } from "./asks.service.ts";
import { TelegramNotificationActions } from "./notification-actions.service.ts";
import { MINI_APP_MAX_AGE_MS } from "../auth/telegram-link.ts";
import { TelegramErrors, telegramFailureCode } from "./telegram.errors.ts";

const MENU_SETTLE_MS = 500;
// who the bot is changes only by hand in @BotFather
const IDENTITY_TTL_MS = 5 * 60 * 1000;

interface Running {
  connection: BotConnection;
  mosaic: MosaicBot | null;
  /** polling or the webhook is in place, so updates arrive */
  receiving: boolean;
}

/** rebuilds the bot when the connection changes, no process restart needed (ADR-0028) */
@Injectable()
export class BotService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger("Telegram");
  private readonly box: SecretBox;
  private current: Running | null = null;
  // reloads run one after another, so two saves cannot leave two pollers behind
  private queue: Promise<void> = Promise.resolve();
  // modules come one after another; the menu is written once they have settled
  private menuTimer: ReturnType<typeof setTimeout> | undefined;
  private unwatch: (() => void) | undefined;
  private known: { token: string; at: number; handle: BotHandle } | null = null;

  constructor(
    @Inject(TELEGRAM_OPTIONS) private readonly options: TelegramOptions,
    @InjectPrisma() private readonly prisma: Database,
    private readonly auth: AuthService,
    private readonly origins: AllowedOrigins,
    private readonly chat: TelegramChatService,
    private readonly calendar: TelegramCalendarService,
    private readonly memory: TelegramMemoryService,
    private readonly capture: TelegramCaptureService,
    private readonly forwards: TelegramForwardsService,
    private readonly approvals: OwnerApprovals,
    private readonly installQuestions: InstallQuestions,
    private readonly drafts: TelegramDraftsService,
    private readonly notificationActions: TelegramNotificationActions,
    private readonly asks: TelegramAsks,
    private readonly moduleCommands: TelegramModuleCommands,
    private readonly modules: ModuleManager,
    private readonly signIns: SignInRequests,
    private readonly registration: RegistrationService,
    private readonly profiles: ProfileService,
    private readonly limiter: RateLimiter,
  ) {
    this.box = new SecretBox(options.secret);
  }

  get mosaic(): MosaicBot | null {
    return this.current?.mosaic ?? null;
  }

  get webhookActive(): boolean {
    return this.current?.mosaic != null && this.current.connection.mode === "webhook";
  }

  get receiving(): boolean {
    return this.current?.receiving ?? false;
  }

  connection(): Promise<BotConnection> {
    return resolveBotConnection(this.prisma, this.box, {
      token: this.options.token,
      mode: this.options.mode,
    });
  }

  probe(token: string) {
    return createBotProbe({ token, apiRoot: this.options.apiRoot });
  }

  /** Who the running bot is, for the links that open it; null while it is off or Telegram is away */
  async identity(): Promise<BotHandle | null> {
    const token = this.current?.mosaic ? this.current.connection.token : undefined;
    if (token === undefined) return null;
    const cached = this.known?.token === token ? this.known : null;
    if (cached && Date.now() - cached.at < IDENTITY_TTL_MS) return cached.handle;
    const asked = await this.probe(token).identity();
    if (!asked.ok || asked.value.username === "") return cached?.handle ?? null;
    const handle = { username: asked.value.username, mainMiniApp: asked.value.mainMiniApp };
    this.known = { token, at: Date.now(), handle };
    return handle;
  }

  /** The address web_app buttons open now, null while the Mini App is off or has no https address */
  async miniAppUrl(): Promise<string | null> {
    return liveMiniAppUrl(await readMiniAppSettings(this.prisma), this.options.publicUrl);
  }

  reload(): Promise<void> {
    const next = this.queue.then(() => this.apply());
    this.queue = next.catch(() => undefined);
    return next;
  }

  async openProjectTopic(telegramId: bigint, title: string): Promise<number> {
    const bot = this.current?.mosaic?.bot;
    if (!bot) throw new AppError(TelegramErrors.TELEGRAM_BOT_OFF);
    const chatId = Number(telegramId);
    try {
      // asked every time: the owner turns topics on in @BotFather while the hub runs
      const me = await bot.api.getMe();
      if (!me.has_topics_enabled) throw new AppError(TelegramErrors.TELEGRAM_TOPICS_OFF);
      const topic = await bot.api.createForumTopic(chatId, title);
      const text = projectTopicGreeting(await this.chat.localeOf(telegramId), title);
      await bot.api.sendMessage(chatId, text, { message_thread_id: topic.message_thread_id });
      return topic.message_thread_id;
    } catch (error: unknown) {
      if (error instanceof AppError) throw error;
      await this.fault("topic", telegramFailureCode(classifyTelegramError(error)), String(error));
      throw new AppError(telegramFailureCode(classifyTelegramError(error)));
    }
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.reload();
    this.unwatch = this.modules.onContributionsChange(() => {
      clearTimeout(this.menuTimer);
      this.menuTimer = setTimeout(() => void this.listCommands(), MENU_SETTLE_MS);
    });
  }

  /** A menu that fails to update must not keep the bot from working */
  private async listCommands(): Promise<void> {
    await this.current?.mosaic?.registerCommands().catch((error: unknown) => this.menuFault(error));
    for (const account of await ordinaryAccounts(this.prisma)) await this.listCommandsOf(account);
  }

  async refreshCommandsOf(telegramId: bigint): Promise<void> {
    const account = await telegramOwnerOf(this.prisma, telegramId);
    if (account?.role === "user") await this.listCommandsOf({ id: account.id, telegramId });
  }

  /** the command menu of one chat, after what its account may use has changed */
  async refreshCommands(userId: string): Promise<void> {
    const [account] = await ordinaryAccounts(this.prisma, userId);
    if (account) await this.listCommandsOf(account);
  }

  private async listCommandsOf(account: { id: string; telegramId: bigint }): Promise<void> {
    const mosaic = this.current?.mosaic;
    if (!mosaic) return;
    await asTelegramOwner(this.prisma, account.telegramId, undefined, () =>
      mosaic.registerCommandsFor(account.telegramId),
    ).catch((error: unknown) => this.menuFault(error));
  }

  private menuFault(error: unknown): Promise<void> {
    return this.fault("start", telegramFailureCode(classifyTelegramError(error)), String(error));
  }

  async onApplicationShutdown(): Promise<void> {
    this.unwatch?.();
    clearTimeout(this.menuTimer);
    await this.queue;
    if (this.current) await this.halt(this.current);
    this.current = null;
  }

  private async fault(where: string, code: string, detail: string): Promise<void> {
    this.logger.warn(`${where}: ${detail}`);
    await noteTelegramFault(this.prisma, { where, code, detail }).catch((error: unknown) =>
      this.logger.error(`could not store the Telegram error: ${String(error)}`),
    );
  }

  private async halt(running: Running): Promise<void> {
    if (!running.mosaic?.bot.isRunning()) return;
    // stopping confirms the offset with Telegram, which fails with a revoked token
    await running.mosaic.bot.stop().catch((error: unknown) => {
      this.logger.warn(`polling did not stop cleanly: ${String(error)}`);
    });
  }

  private async apply(): Promise<void> {
    const previous = this.current;
    const connection = await this.connection();
    if (previous) {
      await this.halt(previous);
      const { token, mode } = previous.connection;
      const leaves = token !== connection.token || connection.mode === "off";
      // best effort: the old bot must not keep delivering to this hub
      if (token !== undefined && mode === "webhook" && previous.mosaic && leaves)
        await this.probe(token).removeWebhook();
    }
    this.current = null;
    this.auth.detachTelegram();
    this.approvals.detach();
    this.installQuestions.detach();
    await this.refreshOrigins();
    if (connection.unreadable)
      await this.fault(
        "start",
        TelegramErrors.TELEGRAM_TOKEN_REJECTED,
        "the stored token cannot be opened with the instance key",
      );
    const { token, mode } = connection;
    if (token === undefined || mode === "off") {
      this.current = { connection, mosaic: null, receiving: false };
      return;
    }
    const mosaic = this.build(token);
    const running: Running = { connection, mosaic, receiving: false };
    this.current = running;
    this.auth.attachTelegram({
      identity: () => this.identity(),
      verifyInitData: (raw) => verifyInitData(raw, token, MINI_APP_MAX_AGE_MS),
      noteProfile: (profile) => this.profiles.seen(profile, this.photoSource(token)),
    });
    this.approvals.attach(mosaic.sendTrustRequest);
    this.installQuestions.attach({
      send: mosaic.sendInstallQuestion,
      close: mosaic.closeInstallQuestion,
    });
    if (!connection.unreadable) await clearTelegramFault(this.prisma);
    await this.listCommands();
    await this.applyMenu();
    await this.receive(running);
  }

  private async receive(running: Running): Promise<void> {
    const bot = running.mosaic?.bot;
    if (!bot) return;
    if (running.connection.mode === "polling") {
      running.receiving = true;
      // start() resolves only when polling stops, so it must not be awaited here
      bot
        .start({
          allowed_updates: ALLOWED_UPDATES,
          onStart: (info) => {
            this.logger.log(`polling as @${info.username}`);
            // the bot was replaced while it was starting
            if (this.current !== running) void bot.stop();
          },
        })
        .catch(async (error: unknown) => {
          if (this.current !== running) return;
          running.receiving = false;
          await this.fault(
            "polling",
            telegramFailureCode(classifyTelegramError(error)),
            String(error),
          );
        });
      return;
    }
    const url = webhookUrl(this.options.publicUrl);
    if (!url.startsWith("https://")) {
      await this.fault(
        "webhook",
        TelegramErrors.TELEGRAM_WEBHOOK_NEEDS_HTTPS,
        `webhook mode needs an https PUBLIC_URL, ${url} is not; polling works without it`,
      );
      return;
    }
    try {
      await bot.api.setWebhook(url, {
        secret_token: webhookSecret(this.options.secret),
        allowed_updates: ALLOWED_UPDATES,
      });
      running.receiving = true;
      this.logger.log(`webhook set to ${url}`);
    } catch (error: unknown) {
      await this.fault("webhook", telegramFailureCode(classifyTelegramError(error)), String(error));
    }
  }

  private async refreshOrigins(): Promise<void> {
    const url = await this.miniAppUrl();
    this.origins.allowMiniApp(url === null ? null : new URL(url).origin);
  }

  /** The button next to the message field of every account's chat, and the origin the Mini App writes from */
  async applyMenu(): Promise<void> {
    await this.refreshOrigins();
    const token = this.current?.mosaic ? this.current.connection.token : undefined;
    if (token === undefined) return;
    const settings = await readMiniAppSettings(this.prisma);
    const url = liveMiniAppUrl(settings, this.options.publicUrl);
    const button =
      url !== null && settings.menuButton
        ? ({ kind: "app", text: settings.menuLabel, url } as const)
        : ({ kind: "commands" } as const);
    // chat by chat: a default for everyone would offer the Mini App to strangers
    for (const telegramId of await activeTelegramIds(this.prisma)) {
      const result = await this.probe(token).setMenuButton(Number(telegramId), button);
      if (!result.ok) await this.fault("menu", telegramFailureCode(result.reason), result.detail);
    }
  }

  /** back to the plain command list: an account that lost its way in is not offered the app */
  async dropMenu(telegramId: bigint): Promise<void> {
    const token = this.current?.mosaic ? this.current.connection.token : undefined;
    if (token === undefined) return;
    const result = await this.probe(token).setMenuButton(Number(telegramId), { kind: "commands" });
    if (!result.ok) await this.fault("menu", telegramFailureCode(result.reason), result.detail);
  }

  /** the picture comes through the bot only; null when Telegram could not be asked */
  private photoSource(token: string): PhotoSource {
    return async (telegramId) => {
      const found = await this.probe(token).profilePhoto(Number(telegramId));
      return found.ok ? found.value : null;
    };
  }

  private build(token: string): MosaicBot {
    const { auth, chat, options } = this;
    return createBot({
      token,
      directory: {
        isKnownUser: (id) => auth.isKnownUser(id),
        localeOf: (id): Promise<Locale> => chat.localeOf(id),
        admit: async (id) => {
          const account = await telegramOwnerOf(this.prisma, id);
          if (!account) return null;
          const gate = { prisma: this.prisma, limiter: this.limiter };
          return countAccountUse(gate, account.id, "bot");
        },
        noteStranger: (stranger) => noteStranger(this.prisma, stranger),
        seen: (profile) => this.profiles.seen(profile, this.photoSource(token)),
        reach: async (id, blocked) => {
          const account = await telegramOwnerOf(this.prisma, id);
          if (account) await noteBotReach(this.prisma, account.id, blocked);
        },
      },
      login: {
        open: (telegramId, link) => this.signIns.open(telegramId, link),
        answer: (telegramId, code) => this.signIns.answer(telegramId, code),
        decline: (telegramId, challengeId) => this.signIns.decline(telegramId, challengeId),
      },
      join: {
        offer: (telegramId, code) => this.registration.offer(telegramId, code),
        accept: async (newcomer, code) => {
          const outcome = await this.registration.accept(newcomer, code, {
            source: "telegram",
            ip: null,
            userAgent: null,
          });
          if (outcome === "joined") await this.refreshCommandsOf(newcomer.telegramId);
          return outcome;
        },
      },
      chat,
      snooze: chat,
      background: chat,
      calendar: this.calendar,
      memory: this.memory,
      capture: this.capture,
      forwards: this.forwards,
      approvals: this.approvals,
      installApprovals: this.installQuestions,
      drafts: this.drafts,
      notificationActions: this.notificationActions,
      asks: this.asks,
      moduleCommands: this.moduleCommands,
      updates: chat,
      webUrl: options.publicUrl,
      miniApp: () => this.miniAppUrl(),
      // a chat that starts now may not have taken the button yet
      started: () => this.applyMenu(),
      refusalOf: accountRefusal,
      log: (message) => this.logger.warn(message),
      onError: (error) => void this.fault("update", "INTERNAL", String(error)),
      ...(options.apiRoot && { apiRoot: options.apiRoot }),
      ...(options.editIntervalMs !== undefined && { editIntervalMs: options.editIntervalMs }),
    });
  }
}
