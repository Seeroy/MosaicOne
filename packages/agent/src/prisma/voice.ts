import { toLocale } from "@mosaic/i18n";
import {
  type AiRuntime,
  AiErrors,
  createRoleClient,
  hearsAudio,
  type RoleClient,
  sniffAudio,
  UsageMeter,
} from "@mosaic/ai";
import { AppError, type Database, RequestContext, type SecretBox } from "@mosaic/core";
import { MAX_VOICE_BYTES, MediaErrors, transcribe, voiceOf, withRecording } from "@mosaic/media";
import type { ChatCompletionContentPart } from "openai/resources/chat/completions";
import { modelChoiceOf } from "../model-choice.ts";
import { readAiDisabled } from "./ai-state.ts";
import { askRole } from "./models.ts";
import { loadExchangeRates, PrismaRoleStore, PrismaUsageSink } from "./ai-stores.ts";

export interface VoiceDeps {
  prisma: Database;
  secrets: SecretBox;
  runtime: AiRuntime;
}

/** audio is passed through and never stored; `source` goes to ai_usage, such as voice:web */
export async function transcribeRecording(
  deps: VoiceDeps,
  audio: { bytes: Uint8Array; fileName: string; mime: string },
  source: string,
): Promise<string> {
  const { prisma, runtime } = deps;
  if (audio.bytes.byteLength === 0) throw new AppError(MediaErrors.ATTACHMENT_UNREADABLE);
  if (audio.bytes.byteLength > MAX_VOICE_BYTES)
    throw new AppError(MediaErrors.ATTACHMENT_TOO_LARGE);
  if (await readAiDisabled(prisma, RequestContext.userId()))
    throw new AppError(AiErrors.AI_DISABLED);
  const owner = await prisma.user.findUnique({
    where: { id: RequestContext.userId() },
    select: { language: true },
  });
  const meter = new UsageMeter(
    new PrismaUsageSink(prisma, "voice", source),
    await loadExchangeRates(prisma),
  );
  const signal = AbortSignal.timeout(runtime.timeoutMs);
  const { value } = await askRole(
    { prisma, roles: new PrismaRoleStore(prisma, deps.secrets), runtime },
    "voice",
    signal,
    (role) =>
      role.slot(signal, () => transcribe(role, meter, audio, signal, toLocale(owner?.language))),
  );
  return value;
}

/** Whether the model that answers in this conversation can be handed the recording itself */
export async function chatHears(
  deps: VoiceDeps,
  conversationId: string,
  bytes: Uint8Array,
): Promise<boolean> {
  const format = sniffAudio(bytes);
  if (format === null) return false;
  const conversation = await deps.prisma.conversation.findFirst({
    where: { id: conversationId },
    include: { project: true },
  });
  if (!conversation) return false;
  const project = conversation.project?.deletedAt === null ? conversation.project : null;
  const choice = modelChoiceOf(conversation) ?? (project && modelChoiceOf(project));
  const roles = new PrismaRoleStore(deps.prisma, deps.secrets);
  const chosen = choice ? await roles.configFor("chat", choice) : null;
  const config = chosen ?? (await roles.getRole("chat"));
  if (!config || !deps.runtime.providers.has(config.kind)) return false;
  return hearsAudio(createRoleClient(config, deps.runtime), format);
}

/** the file is fetched from Telegram again since nothing was kept, any failure leaves the text only */
export async function attachRecording(
  content: string | ChatCompletionContentPart[],
  parts: unknown,
  role: RoleClient,
  download: ((telegramFileId: string) => Promise<Uint8Array>) | undefined,
  log: (message: string) => void,
): Promise<string | ChatCompletionContentPart[]> {
  const voice = voiceOf(parts);
  if (!voice || !download || !role.capabilities.audio) return content;
  try {
    const bytes = await download(voice.telegramFileId);
    const format = sniffAudio(bytes);
    if (format === null || !hearsAudio(role, format)) return content;
    return withRecording(content, { bytes, format });
  } catch (error: unknown) {
    log(`the recording was not attached: ${error instanceof Error ? error.message : "unknown"}`);
    return content;
  }
}
