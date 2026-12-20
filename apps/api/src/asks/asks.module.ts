import { ASKS_QUEUE_NAME } from "@mosaic/agent/asks";
import { type DynamicModule, Global, Module } from "@nestjs/common";
import { Queue } from "bullmq";
import { AskRows } from "./ask-rows.service.ts";
import { AskSettingsService } from "./ask-settings.service.ts";
import { AskViewsService } from "./ask-views.service.ts";
import { AsksController } from "./asks.controller.ts";
import { ASKS_QUEUE, AsksService } from "./asks.service.ts";

@Global()
@Module({})
export class AsksModule {
  static forRoot(redisUrl: string): DynamicModule {
    return {
      module: AsksModule,
      controllers: [AsksController],
      providers: [
        {
          provide: ASKS_QUEUE,
          useFactory: () => new Queue(ASKS_QUEUE_NAME, { connection: { url: redisUrl } }),
        },
        AskViewsService,
        AskRows,
        AskSettingsService,
        AsksService,
      ],
      exports: [AsksService, AskViewsService],
    };
  }
}
