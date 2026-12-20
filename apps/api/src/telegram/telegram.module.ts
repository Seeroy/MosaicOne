import { AppError, CommonErrors, Public } from "@mosaic/core";
import {
  Body,
  Controller,
  type DynamicModule,
  Global,
  Headers,
  Inject,
  Module,
  Post,
  Res,
} from "@nestjs/common";
import { ApiExcludeEndpoint } from "@nestjs/swagger";
import { CaptureController } from "../capture/capture.controller.ts";
import { CaptureService } from "../capture/capture.service.ts";
import { OwnerApprovals } from "./approvals.service.ts";
import { InstallQuestions } from "./install-questions.service.ts";
import { TelegramAsks } from "./asks.service.ts";
import {
  TELEGRAM_OPTIONS,
  type TelegramOptions,
  webhookSecret,
  webhookUrl,
} from "./bot-options.ts";
import { BotService } from "./bot.service.ts";
import { TelegramBackgroundService } from "./background.service.ts";
import { TelegramCaptureService } from "./capture.service.ts";
import { TelegramCalendarService } from "./calendar.service.ts";
import { TelegramMemoryService } from "./memory.service.ts";
import { ChatArtifacts } from "./chat-artifacts.service.ts";
import { ChatCards } from "./chat-cards.service.ts";
import { TelegramForwardsService } from "./forwards.service.ts";
import { InvitationController } from "./invitation.controller.ts";
import { ChatMessages } from "./chat-messages.service.ts";
import { ChatRuns } from "./chat-runs.service.ts";
import { ChatTargets } from "./chat-targets.service.ts";
import { ChatViews } from "./chat-views.service.ts";
import { TelegramChatService } from "./chat.service.ts";
import { OverLimitService } from "./over-limit.service.ts";
import { TelegramDeliveryService } from "./delivery.service.ts";
import { TelegramDraftsService } from "./drafts.service.ts";
import { TelegramModuleCommands } from "./module-commands.service.ts";
import { TelegramNotificationActions } from "./notification-actions.service.ts";
import { TelegramSettingsController } from "./settings.controller.ts";
import { TelegramSettingsService } from "./settings.service.ts";
import { TelegramWidgetsService } from "./widgets.service.ts";
import type { HeaderResponse } from "../http/header-response.ts";

export { type TelegramOptions, webhookSecret } from "./bot-options.ts";

interface RawResponse extends HeaderResponse {
  status(code: number): unknown;
}

/** the secret header is the only credential, the bot handler checks it */
@Public()
@Controller("telegram")
class TelegramController {
  constructor(
    private readonly bot: BotService,
    @Inject(TELEGRAM_OPTIONS) private readonly options: TelegramOptions,
  ) {}

  @Post("webhook")
  @ApiExcludeEndpoint()
  async webhook(
    @Body() body: unknown,
    @Headers("x-telegram-bot-api-secret-token") secretHeader: string | undefined,
    @Res({ passthrough: true }) response: RawResponse,
  ): Promise<string> {
    const { mosaic } = this.bot;
    if (!mosaic || !this.bot.webhookActive) throw new AppError(CommonErrors.NOT_FOUND);
    const request = new Request(webhookUrl(this.options.publicUrl), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-telegram-bot-api-secret-token": secretHeader ?? "",
      },
      body: JSON.stringify(body),
    });
    const reply = await mosaic.webhook(webhookSecret(this.options.secret))(request);
    response.status(reply.status);
    const type = reply.headers.get("content-type");
    if (type) response.setHeader("Content-Type", type);
    return reply.text();
  }
}

/** The bot, its settings and the quick capture it shares with the web composer */
@Global()
@Module({})
export class TelegramModule {
  static forRoot(options: TelegramOptions): DynamicModule {
    return {
      module: TelegramModule,
      controllers: [
        TelegramController,
        TelegramSettingsController,
        CaptureController,
        InvitationController,
      ],
      providers: [
        { provide: TELEGRAM_OPTIONS, useValue: options },
        CaptureService,
        TelegramCaptureService,
        TelegramCalendarService,
        TelegramMemoryService,
        OwnerApprovals,
        InstallQuestions,
        TelegramChatService,
        ChatArtifacts,
        ChatCards,
        ChatRuns,
        TelegramForwardsService,
        ChatMessages,
        ChatTargets,
        ChatViews,
        OverLimitService,
        TelegramDraftsService,
        TelegramNotificationActions,
        TelegramAsks,
        TelegramModuleCommands,
        BotService,
        TelegramDeliveryService,
        TelegramBackgroundService,
        TelegramWidgetsService,
        TelegramSettingsService,
      ],
      exports: [OwnerApprovals, InstallQuestions, BotService],
    };
  }
}
