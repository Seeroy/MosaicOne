import { PICTURE_QUEUE_NAME } from "@mosaic/agent/queued-picture";
import { VOICE_QUEUE_NAME } from "@mosaic/agent/voice-later";
import { createEndpointGuard, type GuardOptions, type ProviderRegistry } from "@mosaic/ai";
import { ArtifactService } from "@mosaic/artifacts";
import { SecretBox } from "@mosaic/core";
import { AttachmentService } from "@mosaic/media";
import {
  type DynamicModule,
  Inject,
  Injectable,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { Queue } from "bullmq";
import { AiSettingsController } from "./ai-settings.controller.ts";
import { ConversationsController } from "./conversations.controller.ts";
import { RunsController } from "./runs.controller.ts";
import { ToolCallsController } from "./tool-calls.controller.ts";
import { MediaController } from "./media.controller.ts";
import { VoiceReplyService } from "./voice-reply.service.ts";
import { VoiceService } from "./voice.service.ts";
import {
  AGENT_QUEUE,
  AGENT_QUEUE_NAME,
  AI_GUARD,
  AI_RUNTIME_OPTIONS,
  PICTURE_QUEUE,
  SECRET_BOX,
  PROVIDER_REGISTRY,
  VOICE_QUEUE,
} from "./agent.tokens.ts";
import { AiSettingsService } from "./ai-settings.service.ts";
import { AiSharedService } from "./ai-shared.service.ts";
import { ChatInsightsService } from "./chat-insights.service.ts";
import { ConfirmationService } from "./confirmation.service.ts";
import { ConversationPartsService } from "./conversation-parts.service.ts";
import { ConversationsService } from "./conversations.service.ts";
import { ProjectsController } from "../projects/projects.controller.ts";
import { ProjectsService } from "../projects/projects.service.ts";
import { QueuedPictures } from "./queued-pictures.service.ts";
import { WidgetSources } from "../home/widget-sources.ts";
import { ToolCallsService } from "./tool-calls.service.ts";

export interface AgentModuleOptions {
  /** core provider kinds plus those modules registered */
  providers: ProviderRegistry;
  redisUrl: string;
  /** the same key that seals provider keys and other secrets */
  secretsKey: string;
  guard: GuardOptions;
  timeoutMs: number;
}

@Injectable()
class QueueCloser implements OnApplicationShutdown {
  constructor(
    @Inject(AGENT_QUEUE) private readonly runs: Queue,
    @Inject(VOICE_QUEUE) private readonly voice: Queue,
    @Inject(PICTURE_QUEUE) private readonly pictures: Queue,
  ) {}
  async onApplicationShutdown(): Promise<void> {
    await Promise.all([this.runs.close(), this.voice.close(), this.pictures.close()]);
  }
}

@Module({})
export class AgentModule {
  static forRoot(options: AgentModuleOptions): DynamicModule {
    return {
      module: AgentModule,
      // the Telegram bot uses the same agent services as the web app
      global: true,
      exports: [
        ConversationsService,
        ConfirmationService,
        ConversationPartsService,
        ToolCallsService,
        AttachmentService,
        VoiceService,
        VoiceReplyService,
        WidgetSources,
      ],
      controllers: [
        ConversationsController,
        RunsController,
        ToolCallsController,
        ProjectsController,
        AiSettingsController,
        MediaController,
      ],
      providers: [
        {
          provide: AGENT_QUEUE,
          useFactory: () => new Queue(AGENT_QUEUE_NAME, { connection: { url: options.redisUrl } }),
        },
        {
          provide: VOICE_QUEUE,
          useFactory: () => new Queue(VOICE_QUEUE_NAME, { connection: { url: options.redisUrl } }),
        },
        {
          provide: PICTURE_QUEUE,
          useFactory: () =>
            new Queue(PICTURE_QUEUE_NAME, { connection: { url: options.redisUrl } }),
        },
        { provide: SECRET_BOX, useFactory: () => new SecretBox(options.secretsKey) },
        { provide: AI_GUARD, useFactory: () => createEndpointGuard(options.guard) },
        { provide: PROVIDER_REGISTRY, useValue: options.providers },
        { provide: AI_RUNTIME_OPTIONS, useValue: { timeoutMs: options.timeoutMs } },
        {
          provide: AttachmentService,
          inject: [ArtifactService],
          useFactory: (artifacts: ArtifactService) => new AttachmentService(artifacts),
        },
        VoiceService,
        VoiceReplyService,
        ConversationsService,
        ConfirmationService,
        ConversationPartsService,
        ChatInsightsService,
        ProjectsService,
        AiSettingsService,
        AiSharedService,
        QueuedPictures,
        ToolCallsService,
        WidgetSources,
        QueueCloser,
      ],
    };
  }
}
