import { createRedisLimiter } from "@mosaic/agent/limiter";
import { chatHears, transcribeRecording, type VoiceDeps } from "@mosaic/agent/voice";
import { VOICE_LATER_OPTIONS, type VoiceLaterJob } from "@mosaic/agent/voice-later";
import type { EndpointGuard, ProviderRegistry } from "@mosaic/ai";
import { type Database, InjectPrisma, InjectRedis, type SecretBox } from "@mosaic/core";
import { Inject, Injectable } from "@nestjs/common";
import type { Queue } from "bullmq";
import type { Redis } from "ioredis";
import {
  AI_GUARD,
  AI_RUNTIME_OPTIONS,
  PROVIDER_REGISTRY,
  SECRET_BOX,
  VOICE_QUEUE,
} from "./agent.tokens.ts";
import type { AiRuntimeOptions } from "./ai-settings.service.ts";

/** the audio is passed through and never stored (docs/spec.md 6.8) */
@Injectable()
export class VoiceService {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @Inject(SECRET_BOX) private readonly secrets: SecretBox,
    @Inject(AI_GUARD) private readonly guard: EndpointGuard,
    @Inject(AI_RUNTIME_OPTIONS) private readonly options: AiRuntimeOptions,
    @Inject(PROVIDER_REGISTRY) private readonly registry: ProviderRegistry,
    @InjectRedis() private readonly redis: Redis,
    @Inject(VOICE_QUEUE) private readonly queue: Queue,
  ) {}

  /** `source` is what the call was for in `ai_usage`, such as `voice:web` or `voice:telegram` */
  transcribe(
    audio: { bytes: Uint8Array; fileName: string; mime: string },
    source: string,
  ): Promise<string> {
    return transcribeRecording(this.deps(), audio, source);
  }

  /** Whether the model of the conversation can be handed the recording itself */
  hears(conversationId: string, audio: Uint8Array): Promise<boolean> {
    return chatHears(this.deps(), conversationId, audio);
  }

  async later(job: VoiceLaterJob): Promise<void> {
    await this.queue.add("transcribe", job, VOICE_LATER_OPTIONS);
  }

  private deps(): VoiceDeps {
    return {
      prisma: this.prisma,
      secrets: this.secrets,
      runtime: {
        providers: this.registry,
        guardedFetch: this.guard.guardedFetch,
        timeoutMs: this.options.timeoutMs,
        limiter: createRedisLimiter(this.redis),
      },
    };
  }
}
