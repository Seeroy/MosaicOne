import { toLocale } from "@mosaic/i18n";
import {
  AdminOnly,
  AppError,
  Audit,
  CommonErrors,
  type Database,
  Endpoint,
  diffChanges,
  InjectPrisma,
  InjectRedis,
  RequestContext,
} from "@mosaic/core";
import {
  buildReport,
  chooseTelemetry,
  collectHost,
  completeOnboarding,
  ONBOARDING_STEPS,
  readHttpErrors,
  readOnboarding,
  readTelegramSettings,
  readTelemetry,
  readTheme,
  saveTheme,
  ThemeSchema,
  resetOnboarding,
  ReportSchema,
  saveOnboardingStep,
  telemetryLocked,
  writeTelegramSettings,
} from "@mosaic/instance";
import { CORE_VERSION } from "@mosaic/module-runtime";
import { isTimeZone } from "@mosaic/scheduler";
import { Body, Controller, Get, HttpCode, HttpStatus, Post, Put, Query } from "@nestjs/common";
import type { Redis } from "ioredis";
import { arch, cpus, platform, totalmem } from "node:os";
import { z } from "zod";
import { SessionOnly, TokenSection } from "../auth/token-scope.ts";

const OnboardingSchema = z
  .object({
    /** index of the step the owner is on; kept on the server so a closed tab resumes there */
    step: z.number().int(),
    steps: z.array(z.string()),
    done: z.boolean(),
  })
  .meta({ id: "Onboarding" });

const ProgressBodySchema = z
  .object({ step: z.number().int().min(0).max(ONBOARDING_STEPS.length) })
  .meta({ id: "OnboardingProgress" });

const ProfileSchema = z
  .object({ language: z.enum(["ru", "en"]), timezone: z.string() })
  .meta({ id: "Profile" });

const PrivacySchema = z
  .object({
    /** null until the owner chooses */
    send: z.boolean().nullable(),
    /** MOSAIC_TELEMETRY=off in the environment: the switch cannot be turned on from here */
    locked: z.boolean(),
    lastSentAt: z.date().nullable(),
    /** the theme the next report would name; kept only while sending is on */
    theme: ThemeSchema.nullable(),
  })
  .meta({ id: "Privacy" });

const ThemeBodySchema = z.object({ theme: ThemeSchema }).meta({ id: "PrivacyTheme" });

const PreviewQuerySchema = z.object({ theme: ThemeSchema.optional() });

const PrivacyBodySchema = z.object({ send: z.boolean() }).meta({ id: "PrivacyChoice" });

const TelegramSettingsSchema = z
  .object({
    /** HTML widgets in Telegram; off by default */
    widgets: z.boolean(),
    /** tokens and price under the answers of the bot; off by default */
    usage: z.boolean(),
  })
  .meta({ id: "TelegramSettings" });

const TelegramSettingsBodySchema = TelegramSettingsSchema.partial().meta({
  id: "TelegramSettingsChange",
});

const PreviewSchema = z
  .object({ report: ReportSchema, bytes: z.number().int() })
  .meta({ id: "ReportPreview" });

@SessionOnly()
@Controller()
export class OnboardingController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  private async view(): Promise<z.output<typeof OnboardingSchema>> {
    const state = await readOnboarding(this.prisma);
    return { step: state.step, steps: [...ONBOARDING_STEPS], done: state.completedAt !== null };
  }

  @Get("onboarding")
  @Endpoint({
    operationId: "getOnboarding",
    summary: "Where the first-run wizard stands",
    response: OnboardingSchema,
  })
  get(): Promise<z.output<typeof OnboardingSchema>> {
    if (RequestContext.current()?.administrator) return this.view();
    // the wizard sets up the installation: for everybody else there is nothing left of it
    const steps = [...ONBOARDING_STEPS];
    return Promise.resolve({ step: steps.length, steps, done: true });
  }

  @AdminOnly()
  @Audit({ skip: true })
  @Put("onboarding/progress")
  @Endpoint({
    operationId: "setOnboardingStep",
    summary: "Remember the step the wizard is on",
    response: OnboardingSchema,
  })
  async progress(
    @Body({ schema: ProgressBodySchema }) body: z.output<typeof ProgressBodySchema>,
  ): Promise<z.output<typeof OnboardingSchema>> {
    await saveOnboardingStep(this.prisma, body.step);
    return this.view();
  }

  @AdminOnly()
  @Audit({ action: "onboarding.complete", category: "settings", resourceType: "onboarding" })
  @Post("onboarding/complete")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "completeOnboarding",
    summary: "Finish the wizard",
    response: OnboardingSchema,
    status: HttpStatus.OK,
  })
  async complete(): Promise<z.output<typeof OnboardingSchema>> {
    await completeOnboarding(this.prisma);
    return this.view();
  }

  @AdminOnly()
  @Audit({ action: "onboarding.restart", category: "settings", resourceType: "onboarding" })
  @Post("onboarding/restart")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "restartOnboarding",
    summary: "Run the wizard again",
    response: OnboardingSchema,
    status: HttpStatus.OK,
  })
  async restart(): Promise<z.output<typeof OnboardingSchema>> {
    await resetOnboarding(this.prisma);
    return this.view();
  }

  @TokenSection("settings")
  @Get("profile")
  @Endpoint({
    operationId: "getProfile",
    summary: "Language and time zone of the owner",
    response: ProfileSchema,
  })
  async profile(): Promise<z.output<typeof ProfileSchema>> {
    const user = await this.prisma.user.findUnique({ where: { id: RequestContext.userId() } });
    if (!user) throw new AppError(CommonErrors.NOT_FOUND);
    return { language: toLocale(user.language), timezone: user.timezone };
  }

  @Audit({ action: "profile.update", category: "settings", resourceType: "profile" })
  @TokenSection("settings")
  @Put("profile")
  @Endpoint({
    operationId: "setProfile",
    summary: "Change the language and the time zone",
    response: ProfileSchema,
  })
  async setProfile(
    @Body({ schema: ProfileSchema }) body: z.output<typeof ProfileSchema>,
  ): Promise<z.output<typeof ProfileSchema>> {
    if (!isTimeZone(body.timezone)) throw new AppError(CommonErrors.VALIDATION_FAILED);
    await this.prisma.user.update({
      where: { id: RequestContext.userId() },
      data: { language: body.language, timezone: body.timezone },
    });
    return body;
  }

  @AdminOnly()
  @Get("privacy")
  @Endpoint({
    operationId: "getPrivacy",
    summary: "The statistics choice and when a report last went out",
    response: PrivacySchema,
  })
  async privacy(): Promise<z.output<typeof PrivacySchema>> {
    const state = await readTelemetry(this.prisma);
    return {
      send: state.choice === null ? null : state.choice === "send",
      locked: telemetryLocked(process.env),
      lastSentAt: state.lastSentAt ? new Date(state.lastSentAt) : null,
      theme: await readTheme(this.prisma),
    };
  }

  @AdminOnly()
  @Audit({ action: "privacy.statistics", category: "settings", resourceType: "privacy" })
  @Put("privacy")
  @Endpoint({
    operationId: "setPrivacy",
    summary: "Send anonymous statistics or send nothing",
    response: PrivacySchema,
  })
  async setPrivacy(
    @Body({ schema: PrivacyBodySchema }) body: z.output<typeof PrivacyBodySchema>,
  ): Promise<z.output<typeof PrivacySchema>> {
    const locked = telemetryLocked(process.env);
    // a forbidding environment wins over any choice: the owner can still say "send nothing"
    if (locked && body.send) throw new AppError(CommonErrors.FORBIDDEN);
    RequestContext.auditNote({ details: { send: body.send } });
    await chooseTelemetry(this.prisma, body.send);
    return this.privacy();
  }

  @AdminOnly()
  // sent by the web on its own whenever the theme changes, so it is not an action of the owner
  @Audit({ skip: true })
  @Put("privacy/theme")
  @Endpoint({
    operationId: "setPrivacyTheme",
    summary: "Tell which theme the browser shows; ignored unless statistics are on",
    response: PrivacySchema,
  })
  async setTheme(
    @Body({ schema: ThemeBodySchema }) body: z.output<typeof ThemeBodySchema>,
  ): Promise<z.output<typeof PrivacySchema>> {
    await saveTheme(this.prisma, body.theme, process.env);
    return this.privacy();
  }

  @TokenSection("settings")
  @Get("telegram/settings")
  @Endpoint({
    operationId: "getTelegramSettings",
    summary: "How the bot answers this person: HTML widgets and the usage line",
    response: TelegramSettingsSchema,
  })
  async telegramSettings(): Promise<z.output<typeof TelegramSettingsSchema>> {
    return readTelegramSettings(this.prisma, RequestContext.userId());
  }

  @Audit({ action: "telegram.settings", category: "settings", resourceType: "telegram" })
  @TokenSection("settings")
  @Put("telegram/settings")
  @Endpoint({
    operationId: "setTelegramSettings",
    summary: "Change how the bot answers; what is not named stays as it is",
    response: TelegramSettingsSchema,
  })
  async setTelegramSettings(
    @Body({ schema: TelegramSettingsBodySchema })
    body: z.output<typeof TelegramSettingsBodySchema>,
  ): Promise<z.output<typeof TelegramSettingsSchema>> {
    const userId = RequestContext.userId();
    const before = await readTelegramSettings(this.prisma, userId);
    const after = await writeTelegramSettings(this.prisma, userId, {
      widgets: body.widgets ?? before.widgets,
      usage: body.usage ?? before.usage,
    });
    RequestContext.auditNote({ changes: diffChanges({ ...before }, { ...after }) });
    return after;
  }

  @AdminOnly()
  @Get("privacy/preview")
  @Endpoint({
    operationId: "previewReport",
    summary: "The exact report the next send would carry",
    response: PreviewSchema,
  })
  async preview(
    @Query({ schema: PreviewQuerySchema }) query: z.output<typeof PreviewQuerySchema>,
  ): Promise<z.output<typeof PreviewSchema>> {
    const host = collectHost(
      {
        version: CORE_VERSION,
        install: process.env["MOSAIC_INSTALL"] ?? "bare",
        telegramEnabled: Boolean(process.env["TELEGRAM_BOT_TOKEN"]),
      },
      {
        platform: platform(),
        arch: arch(),
        cpus: cpus().length,
        totalMemBytes: totalmem(),
        bun: Bun.version,
        uptimeSeconds: process.uptime(),
      },
    );
    const report = await buildReport(this.prisma, host, {
      httpErrors: await readHttpErrors(this.redis),
      theme: query.theme,
    });
    return { report, bytes: new TextEncoder().encode(JSON.stringify(report)).byteLength };
  }
}
