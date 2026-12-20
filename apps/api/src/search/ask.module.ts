import { ASK_QUEUE_NAME } from "@mosaic/agent";
import {
  type DynamicModule,
  Inject,
  Injectable,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { Queue } from "bullmq";
import { AskController } from "./ask.controller.ts";
import { AskService } from "./ask.service.ts";
import { ASK_QUEUE } from "./ask.tokens.ts";

@Injectable()
class AskQueueCloser implements OnApplicationShutdown {
  constructor(@Inject(ASK_QUEUE) private readonly queue: Queue) {}
  async onApplicationShutdown(): Promise<void> {
    await this.queue.close();
  }
}

@Module({})
export class AskModule {
  static forRoot(options: { redisUrl: string }): DynamicModule {
    return {
      module: AskModule,
      controllers: [AskController],
      providers: [
        {
          provide: ASK_QUEUE,
          useFactory: () => new Queue(ASK_QUEUE_NAME, { connection: { url: options.redisUrl } }),
        },
        AskService,
        AskQueueCloser,
      ],
    };
  }
}
