import { toLocale } from "@mosaic/i18n";
import {
  AiErrors,
  type AiRole,
  type AiRuntime,
  createModelGateway,
  type RoleClient,
  UsageMeter,
} from "@mosaic/ai";
import { AppError, type Database, runAsUser, type SecretBox } from "@mosaic/core";
import { classify, describeImage, generateImage, transcribe } from "@mosaic/media";
import { AI_IMAGE_TYPES, type AiCallRole, type AiImageSize } from "@mosaic/sdk";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { IMAGE_TOKENS } from "../context.ts";
import { redactSecrets } from "../redact.ts";
import { createMemoryReservations, type Hold, type Reservations } from "../redis/reservations.ts";
import { moduleUsageSource } from "../spending-limits.ts";
import { IMAGE_TIMEOUT_MS } from "./media.ts";
import { moduleAiLimits } from "./module-ai-limits.ts";
import { askRole } from "./models.ts";
import { loadExchangeRates, PrismaRoleStore, PrismaUsageSink } from "./ai-stores.ts";
import {
  descriptionTokens,
  drawingTokens,
  estimatingSink,
  recordingSeconds,
  recordingTokens,
  textTokens,
  type Tokens,
  totalOf,
} from "./usage-estimates.ts";

// a role has up to three models, each of which may take the whole timeout of a request
const CHAIN_LENGTH = 3;

type ImageMime = (typeof AI_IMAGE_TYPES)[number];

/** base64 */
interface WireImage {
  mime: ImageMime;
  data: string;
}

export interface ModuleAiCaller {
  module: { id: string; slug: string };
  /** `permissions.ai.dailyTokens` of the stored manifest */
  dailyTokens: number;
  userId: string;
  /** the automation of the module the call was made in */
  automation?: string | undefined;
}

export type ModuleCompletion = ModuleAiCaller & {
  role: AiCallRole;
  prompt: string;
  system?: string | undefined;
  images: readonly WireImage[];
};

/** the audio is base64 */
export type ModuleRecording = ModuleAiCaller & { audio: string; mime: string };
export type ModulePicture = ModuleAiCaller & { image: WireImage };
export type ModuleDrawing = ModuleAiCaller & { prompt: string; size: AiImageSize };

interface Refusal {
  ok: false;
  code: string;
  message: string;
  params: Record<string, string>;
}

type Answered<Result> = ({ ok: true; model: string } & Result) | Refusal;

export interface ModuleAi {
  complete(call: ModuleCompletion): Promise<Answered<{ text: string }>>;
  transcribe(call: ModuleRecording): Promise<Answered<{ text: string }>>;
  describeImage(call: ModulePicture): Promise<Answered<{ text: string }>>;
  generateImage(call: ModuleDrawing): Promise<Answered<{ image: WireImage }>>;
}

export interface ModuleAiDeps {
  prisma: Database;
  secrets: SecretBox;
  runtime: AiRuntime;
  /** shared between processes when given; without it a process counts only its own calls */
  reservations?: Reservations | undefined;
}

const messagesOf = (
  call: ModuleCompletion,
  redact: (text: string) => string,
): ChatCompletionMessageParam[] => {
  const prompt = redact(call.prompt);
  return [
    ...(call.system ? [{ role: "system" as const, content: redact(call.system) }] : []),
    {
      role: "user",
      content:
        call.images.length === 0
          ? prompt
          : [
              { type: "text", text: prompt },
              ...call.images.map((image) => ({
                type: "image_url" as const,
                image_url: { url: `data:${image.mime};base64,${image.data}` },
              })),
            ],
    },
  ];
};

const refused = (error: AppError): Refusal => ({
  ok: false,
  code: error.code,
  // the raw words of a provider stay in the core: a module gets the code and the title of the catalog
  message: error.message === error.detail ? "The model call failed" : error.message,
  params: Object.fromEntries(
    Object.entries(error.params ?? {}).map(([key, value]) => [key, String(value)]),
  ),
});

const redactorOf =
  (client: RoleClient) =>
  (text: string): string =>
    redactSecrets(text, [client.connection.apiKey]);

// some providers tell the format of a recording by the name of the file alone
const fileNameOf = (mime: string): string =>
  `recording.${mime.split("/")[1]?.split(";")[0]?.replace("mpeg", "mp3") ?? "ogg"}`;

function imageMimeOf(bytes: Uint8Array): ImageMime {
  const found = classify(bytes, "image/png", "image.png");
  const known = AI_IMAGE_TYPES.find((type) => found.class === "image" && type === found.mime);
  return known ?? "image/png";
}

interface Plan<Result> {
  role: AiRole;
  /** tokens the call is expected to take, checked against the day before anything is sent */
  expected: number;
  /** what the call is taken to have used when the provider counts nothing; no answer: the call failed */
  unreported(answer?: Result): Tokens;
  timeoutMs: number;
  /** a limit of this kind of call besides money and tokens */
  admit?: ((timeZone: string) => Promise<Pick<Hold, "release"> | AppError>) | undefined;
  ask(client: RoleClient, meter: UsageMeter, signal: AbortSignal): Promise<Result>;
}

type Outcome<Result> = { ok: true; model: string; value: Result } | Refusal;

/** checks the AI switch and all limits first, every call that reached a model lands in ai_usage */
export function createModuleAi(deps: ModuleAiDeps): ModuleAi {
  const { prisma, secrets, runtime } = deps;
  const limits = moduleAiLimits(prisma, deps.reservations ?? createMemoryReservations());
  const chainTimeoutMs = runtime.timeoutMs * CHAIN_LENGTH;

  async function ask<Result>(call: ModuleAiCaller, plan: Plan<Result>): Promise<Outcome<Result>> {
    const source = moduleUsageSource(call.module.slug, call.automation);
    const rows = estimatingSink(new PrismaUsageSink(prisma, plan.role, source));
    const meter = new UsageMeter(rows.sink, await loadExchangeRates(prisma));
    const signal = AbortSignal.timeout(plan.timeoutMs);
    const models = { prisma, roles: new PrismaRoleStore(prisma, secrets), runtime };
    let value: Result | undefined;
    try {
      const answered = await askRole(models, plan.role, signal, (client) =>
        plan.ask(client, meter, signal),
      );
      value = answered.value;
      return { ok: true, value: answered.value, model: answered.role.model };
    } finally {
      await rows.flush(plan.unreported(value));
    }
  }

  const guarded = <Result>(call: ModuleAiCaller, plan: Plan<Result>): Promise<Outcome<Result>> =>
    runAsUser(call.userId, { type: "system" }, async () => {
      const owner = await prisma.user.findUniqueOrThrow({
        where: { id: call.userId },
        select: { timezone: true },
      });
      const refusal = await limits.refusalOf(call, owner.timezone);
      if (refusal) return refused(refusal);
      const holds: Array<Pick<Hold, "release">> = [];
      try {
        const tokens = await limits.holdTokens(call, owner.timezone, plan.expected);
        if (tokens instanceof AppError) return refused(tokens);
        holds.push(tokens);
        const admitted = await plan.admit?.(owner.timezone);
        if (admitted instanceof AppError) return refused(admitted);
        if (admitted) holds.push(admitted);
        return await ask(call, plan);
      } catch (error: unknown) {
        if (error instanceof AppError) return refused(error);
        // the hub's own timeout passes through the gateway as an abort
        if (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name)) {
          return refused(new AppError(AiErrors.AI_TIMEOUT));
        }
        throw error;
      } finally {
        await Promise.all(holds.map((hold) => hold.release()));
      }
    });

  const inWords = async (
    call: ModuleAiCaller,
    plan: Plan<string>,
  ): Promise<Answered<{ text: string }>> => {
    const outcome = await guarded(call, plan);
    return outcome.ok ? { ok: true, text: outcome.value, model: outcome.model } : outcome;
  };

  return {
    complete(call) {
      const asked =
        textTokens(`${call.system ?? ""}${call.prompt}`) + call.images.length * IMAGE_TOKENS;
      return inWords(call, {
        role: call.role,
        expected: asked,
        unreported: (answer) => ({
          promptTokens: asked,
          completionTokens: textTokens(answer ?? ""),
        }),
        timeoutMs: chainTimeoutMs,
        async ask(client, meter, signal) {
          const redact = redactorOf(client);
          const answer = await createModelGateway(client, redact).complete(
            { messages: messagesOf(call, redact), meter },
            signal,
          );
          if (answer.usage) await meter.add(client, answer.usage);
          else await meter.recordUnknown(client);
          return answer.content;
        },
      });
    },

    transcribe(call) {
      const bytes = new Uint8Array(Buffer.from(call.audio, "base64"));
      const seconds = recordingSeconds(bytes);
      return inWords(call, {
        role: "voice",
        expected: totalOf(recordingTokens(seconds)),
        unreported: (heard) => recordingTokens(seconds, heard ?? ""),
        timeoutMs: chainTimeoutMs,
        async ask(client, meter, signal) {
          const owner = await prisma.user.findUnique({
            where: { id: call.userId },
            select: { language: true },
          });
          const audio = { bytes, mime: call.mime, fileName: fileNameOf(call.mime) };
          const language = toLocale(owner?.language);
          return client.slot(signal, () => transcribe(client, meter, audio, signal, language));
        },
      });
    },

    describeImage(call) {
      const bytes = new Uint8Array(Buffer.from(call.image.data, "base64"));
      return inWords(call, {
        role: "vision",
        expected: totalOf(descriptionTokens()),
        unreported: (description) => descriptionTokens(description ?? ""),
        timeoutMs: chainTimeoutMs,
        ask: (client, meter, signal) =>
          describeImage(
            client,
            meter,
            { bytes, mime: call.image.mime },
            signal,
            redactorOf(client),
          ),
      });
    },

    async generateImage(call) {
      const outcome = await guarded(call, {
        role: "image",
        expected: totalOf(drawingTokens(call.prompt)),
        unreported: () => drawingTokens(call.prompt),
        timeoutMs: IMAGE_TIMEOUT_MS,
        admit: limits.holdPicture,
        async ask(client, meter, signal) {
          const prompt = redactorOf(client)(call.prompt);
          const { bytes } = await client.slot(signal, () =>
            generateImage(client, meter, { prompt, size: call.size }, signal),
          );
          return { mime: imageMimeOf(bytes), data: Buffer.from(bytes).toString("base64") };
        },
      });
      return outcome.ok ? { ok: true, image: outcome.value, model: outcome.model } : outcome;
    },
  };
}
