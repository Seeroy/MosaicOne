import { fileURLToPath } from "node:url";
import { AuditModule, DbModule, RedisModule, SecretBox } from "@mosaic/core";
import { ModuleDraftsController } from "./drafts/drafts.controller.ts";
import { ModuleDraftsModule } from "./drafts/drafts.module.ts";
import { ModuleCommandsController } from "./drafts/module-commands.controller.ts";
import { ModuleUiController } from "./modules/module-ui.controller.ts";
import { LinksController } from "./links/links.controller.ts";
import { AskModule } from "./search/ask.module.ts";
import { SearchController } from "./search/search.controller.ts";
import { OnboardingController } from "./onboarding/onboarding.controller.ts";
import { WelcomeController } from "./onboarding/welcome.controller.ts";
import { TourController } from "./tour/tour.controller.ts";
import { MemoryController } from "./memory/memory.controller.ts";
import { SettingsTransfer } from "./data/settings-transfer.ts";
import { SettingsTransferController } from "./data/settings-transfer.controller.ts";
import { DataController } from "./data/data.controller.ts";
import { DATA_DATABASE_URL, DATA_DIR, DataService } from "./data/data.service.ts";
import { ExtensionsController } from "./extensions/extensions.controller.ts";
import { ExtensionsModule } from "./extensions/extensions.module.ts";
import { ExtensionOAuthController } from "./extensions/oauth.controller.ts";
import { OwnServersController } from "./extensions/own-servers.controller.ts";
import { TokensController } from "./tokens/tokens.controller.ts";
import { LogsController } from "./logs/logs.controller.ts";
import { QueuesService } from "./logs/queues.service.ts";
import { ModuleSettingsController, SETTINGS_BOX } from "./modules/module-settings.controller.ts";
import { SpendingTargets } from "./usage/spending-targets.service.ts";
import { UsageController } from "./usage/usage.controller.ts";
import { AuditController } from "./audit/audit.controller.ts";
import { AutomationsController } from "./automations/automations.controller.ts";
import { ArtifactsModule, createArtifactStorage, quotaBytesOf } from "@mosaic/artifacts";
import { CalendarController } from "./calendar/calendar.controller.ts";
import { CalendarLayersController } from "./calendar/layers.controller.ts";
import { SharedCalendarController } from "./calendar/shared-calendar.controller.ts";
import { HomeBoards } from "./home/home-boards.ts";
import { HomeController } from "./home/home.controller.ts";
import { PageStorageController } from "./home/page-storage.controller.ts";
import { HomePagesController } from "./home/pages.controller.ts";
import { ThemesController } from "./themes/themes.controller.ts";
import { MobileNavigationController } from "./themes/mobile-navigation.controller.ts";
import { ChatTextController } from "./themes/chat-text.controller.ts";
import { FontsController } from "./themes/fonts.controller.ts";
import { BackgroundTasksController } from "./background/background-tasks.controller.ts";
import { JobsController } from "./jobs/jobs.controller.ts";
import { JobTemplatesController } from "./jobs/templates.controller.ts";
import { ArtifactsController } from "./artifacts/artifacts.controller.ts";
import { NotificationsController } from "./notifications/notifications.controller.ts";
import { PushModule } from "./notifications/push.controller.ts";
import { AgentModule } from "./agent/agent.module.ts";
import { AsksModule } from "./asks/asks.module.ts";
import { ProviderRegistry } from "@mosaic/ai";
import { AccountsController } from "./accounts/accounts.controller.ts";
import { ProfileController } from "./accounts/profile.controller.ts";
import { AccountDeletionController } from "./accounts/account-deletion.controller.ts";
import { AccountsDeletionController } from "./accounts/accounts-deletion.controller.ts";
import { AccountErasure } from "./accounts/account-erasure.service.ts";
import { SharingController } from "./sharing/sharing.controller.ts";
import { SharingModule } from "./sharing/sharing.module.ts";
import { AccountRightsService } from "./accounts/account-rights.service.ts";
import { MyRightsController } from "./accounts/my-rights.controller.ts";
import { RightsController } from "./accounts/rights.controller.ts";
import { AccountBlocking } from "./accounts/blocking.service.ts";
import { InvitesService } from "./accounts/invites.service.ts";
import { AuthModule } from "./auth/auth.module.ts";
import { TelegramModule } from "./telegram/telegram.module.ts";
import { ModuleRuntimeModule } from "@mosaic/module-runtime";
import { type DynamicModule, Module } from "@nestjs/common";
import type { ApiEnv } from "./env.ts";
import { HealthController } from "./health/health.controller.ts";
import { ModulePackagesController } from "./modules/module-packages.controller.ts";
import { StudioController } from "./modules/studio.controller.ts";
import { ModuleDrafts } from "@mosaic/studio";
import { InstallRequestsController } from "./modules/install-requests.controller.ts";
import { InstallRequestAnnouncer } from "./modules/install-request-announcer.service.ts";
import { ModuleInstallRequests } from "./modules/install-requests.service.ts";
import { ModuleTrust } from "./modules/module-trust.service.ts";
import { ModulesController } from "./modules/modules.controller.ts";
import { MyModulesController } from "./modules/my-modules.controller.ts";
import { UpdatesModule } from "./updates/updates.module.ts";
import { WebModule } from "./web/web.module.ts";
import { SystemController } from "./system/system.controller.ts";

const BUILTIN_MODULES = fileURLToPath(new URL("../../../modules/", import.meta.url));

@Module({})
export class AppModule {
  static forRoot(env: ApiEnv): DynamicModule {
    SecretBox.acceptPrevious(env.SECRETS_ENCRYPTION_KEY_PREVIOUS);
    // one registry for this process: modules that activate here add provider kinds to it, the agent reads from it
    const providers = new ProviderRegistry();
    return {
      module: AppModule,
      imports: [
        DbModule.forRoot(env.DATABASE_URL),
        AuditModule,
        RedisModule.forRoot(env.REDIS_URL),
        ArtifactsModule.forRoot({
          storage: createArtifactStorage(env),
          quotaBytes: quotaBytesOf(env),
        }),
        AuthModule.forRoot({
          ownerTelegramId: env.OWNER_TELEGRAM_ID,
          secureCookie: new URL(env.PUBLIC_URL).protocol === "https:",
          secretsKey: env.SECRETS_ENCRYPTION_KEY,
        }),
        // the worker supervises isolated hosts, the api only reaches their sockets
        AgentModule.forRoot({
          providers,
          redisUrl: env.REDIS_URL,
          secretsKey: env.SECRETS_ENCRYPTION_KEY,
          guard: {
            allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
            allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
          },
          timeoutMs: env.AI_TIMEOUT_MS,
        }),
        WebModule.forRoot({
          guard: {
            allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
            allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
          },
        }),
        UpdatesModule.forRoot(env),
        ModuleDraftsModule,
        SharingModule,
        AskModule.forRoot({ redisUrl: env.REDIS_URL }),
        AsksModule.forRoot(env.REDIS_URL),
        ExtensionsModule.forRoot({
          dataDir: env.MODULES_DATA_DIR,
          secretsKey: env.SECRETS_ENCRYPTION_KEY,
          publicUrl: env.PUBLIC_URL,
          redisUrl: env.REDIS_URL,
          guard: {
            allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
            allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
          },
        }),
        PushModule.forRoot({
          secretsKey: env.SECRETS_ENCRYPTION_KEY,
          allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
        }),
        TelegramModule.forRoot({
          token: env.TELEGRAM_BOT_TOKEN,
          mode: env.TELEGRAM_MODE,
          publicUrl: env.PUBLIC_URL,
          secret: env.SECRETS_ENCRYPTION_KEY,
          apiRoot: env.TELEGRAM_API_ROOT,
          sweepMs: env.TELEGRAM_SWEEP_MS,
          editIntervalMs: env.TELEGRAM_EDIT_INTERVAL_MS,
          guard: {
            allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
            allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
          },
        }),
        ModuleRuntimeModule.forRoot({
          process: "api",
          ai: {
            providers,
            guard: {
              allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
              allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
            },
            timeoutMs: env.AI_TIMEOUT_MS,
          },
          dataDir: env.MODULES_DATA_DIR,
          databaseUrl: env.DATABASE_URL,
          redisUrl: env.REDIS_URL,
          secret: env.SECRETS_ENCRYPTION_KEY,
          builtinDir:
            env.BUILTIN_MODULES_DIR ?? (env.NODE_ENV === "test" ? undefined : BUILTIN_MODULES),
          hosts: { mode: "attach", socketDir: env.MODULES_DATA_DIR, hostScript: "" },
        }),
      ],
      controllers: [
        HealthController,
        SystemController,
        MyModulesController,
        ModulesController,
        ModulePackagesController,
        StudioController,
        ModuleSettingsController,
        NotificationsController,
        AutomationsController,
        SearchController,
        AuditController,
        UsageController,
        LogsController,
        TokensController,
        ArtifactsController,
        DataController,
        SettingsTransferController,
        MemoryController,
        OnboardingController,
        WelcomeController,
        TourController,
        JobsController,
        BackgroundTasksController,
        JobTemplatesController,
        CalendarController,
        CalendarLayersController,
        SharedCalendarController,
        HomeController,
        HomePagesController,
        PageStorageController,
        ThemesController,
        FontsController,
        ChatTextController,
        MobileNavigationController,
        ModuleDraftsController,
        ModuleCommandsController,
        ModuleUiController,
        LinksController,
        ExtensionsController,
        ExtensionOAuthController,
        OwnServersController,
        AccountsController,
        ProfileController,
        AccountDeletionController,
        AccountsDeletionController,
        RightsController,
        MyRightsController,
        SharingController,
        InstallRequestsController,
      ],
      providers: [
        AccountBlocking,
        AccountErasure,
        AccountRightsService,
        InvitesService,
        ModuleTrust,
        InstallRequestAnnouncer,
        ModuleInstallRequests,
        HomeBoards,
        QueuesService,
        {
          provide: ModuleDrafts,
          useValue: new ModuleDrafts({
            dataDir: env.MODULES_DATA_DIR,
            hubRoot: new URL("../../../", import.meta.url).pathname,
          }),
        },
        SpendingTargets,
        { provide: SETTINGS_BOX, useValue: new SecretBox(env.SECRETS_ENCRYPTION_KEY) },
        DataService,
        SettingsTransfer,
        { provide: DATA_DATABASE_URL, useValue: env.DATABASE_URL },
        { provide: DATA_DIR, useValue: env.MODULES_DATA_DIR },
      ],
    };
  }
}
