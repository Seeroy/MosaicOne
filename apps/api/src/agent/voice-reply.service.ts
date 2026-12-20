import { redactSecrets } from "@mosaic/agent";
import { loadExchangeRates, PrismaRoleStore, PrismaUsageSink } from "@mosaic/agent/ai-stores";
import {
  type AiRole,
  AiErrors,
  createModelGateway,
  type EndpointGuard,
  type ProviderRegistry,
  resolveRole,
  type RoleClient,
  UsageMeter,
} from "@mosaic/ai";
import {
  AppError,
  type Database,
  InjectPrisma,
  RequestContext,
  type SecretBox,
} from "@mosaic/core";
import { readVoiceReplies } from "@mosaic/instance";
import { cutAtSentence, plainForSpeech, speak, SPOKEN_LIMIT, wantsVoice } from "@mosaic/media";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { z } from "zod";
import { AI_GUARD, AI_RUNTIME_OPTIONS, PROVIDER_REGISTRY, SECRET_BOX } from "./agent.tokens.ts";
import type { AiRuntimeOptions } from "./ai-settings.service.ts";

const SUMMARY_PROMPT =
  "Retell the following answer so that it can be listened to: at most three short sentences with the point of it, in the language of the answer, no lists, no marks, no addresses. Reply with the retelling only.";

const VoicePart = z.object({ type: z.literal("voice") });

export type SpokenAnswer =
  | { kind: "audio"; audio: Uint8Array; summarized: boolean }
  | { kind: "failed"; code: string };

@Injectable()
export class VoiceReplyService {
  private readonly logger = new Logger(VoiceReplyService.name);

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @Inject(SECRET_BOX) private readonly secrets: SecretBox,
    @Inject(AI_GUARD) private readonly guard: EndpointGuard,
    @Inject(AI_RUNTIME_OPTIONS) private readonly options: AiRuntimeOptions,
    @Inject(PROVIDER_REGISTRY) private readonly registry: ProviderRegistry,
  ) {}

  /** null: nothing to say aloud */
  async forRun(runId: string): Promise<SpokenAnswer | null> {
    const settings = await readVoiceReplies(this.prisma, RequestContext.userId());
    if (settings.mode === "never") return null;
    const run = await this.prisma.agentRun.findFirst({
      where: { id: runId, status: "completed" },
      select: { triggerMessageId: true },
    });
    if (!run) return null;
    const [trigger, answer] = await Promise.all([
      this.prisma.message.findFirst({
        where: { id: run.triggerMessageId },
        select: { text: true, parts: true },
      }),
      this.prisma.message.findFirst({
        where: { runId, role: "assistant" },
        orderBy: { createdAt: "desc" },
        select: { text: true },
      }),
    ]);
    if (!trigger || !answer) return null;
    const spoken =
      Array.isArray(trigger.parts) &&
      trigger.parts.some((part) => VoicePart.safeParse(part).success);
    if (!wantsVoice(settings.mode, { text: trigger.text, spoken })) return null;
    const text = plainForSpeech(answer.text);
    if (text === "") return null;

    try {
      const role = await this.role("tts");
      const summarized = text.length > SPOKEN_LIMIT;
      const audio = await speak(role, await this.meter("tts", runId), {
        text: summarized ? await this.summary(text, runId) : text,
        voice: settings.voice,
        speed: settings.speed,
      });
      return { kind: "audio", audio, summarized };
    } catch (error: unknown) {
      if (!(error instanceof AppError)) throw error;
      this.logger.warn(`voice reply for run ${runId} failed: ${error.code}`);
      return { kind: "failed", code: error.code };
    }
  }

  private async summary(text: string, runId: string): Promise<string> {
    for (const key of ["fast", "chat"] as const) {
      try {
        const role = await this.role(key);
        const meter = await this.meter(key, runId);
        const reply = await createModelGateway(role, (raw) =>
          redactSecrets(raw, [role.connection.apiKey]),
        ).complete(
          {
            messages: [
              { role: "system", content: SUMMARY_PROMPT },
              { role: "user", content: text.slice(0, 12_000) },
            ],
            meter,
          },
          AbortSignal.timeout(this.options.timeoutMs),
        );
        await meter.add(role, reply.usage);
        const retold = plainForSpeech(reply.content);
        if (retold !== "") return cutAtSentence(retold, SPOKEN_LIMIT * 2);
      } catch (error: unknown) {
        if (!(error instanceof AppError && error.code === AiErrors.AI_NOT_CONFIGURED))
          this.logger.warn(`could not shorten the answer of run ${runId}: ${String(error)}`);
      }
    }
    return cutAtSentence(text);
  }

  private role(key: AiRole): Promise<RoleClient> {
    return resolveRole(new PrismaRoleStore(this.prisma, this.secrets), key, {
      providers: this.registry,
      guardedFetch: this.guard.guardedFetch,
      timeoutMs: this.options.timeoutMs,
    });
  }

  private async meter(role: AiRole, runId: string): Promise<UsageMeter> {
    return new UsageMeter(
      new PrismaUsageSink(this.prisma, role, `run:${runId}`),
      await loadExchangeRates(this.prisma),
    );
  }
}
