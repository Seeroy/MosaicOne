import { AiErrors, type RoleClient, toAiError, type UsageMeter } from "@mosaic/ai";
import { AppError } from "@mosaic/core";
import type { CompletionUsage } from "openai/resources/completions";
import { headerCost } from "./media-meter.ts";

interface Spoken {
  audio: Uint8Array;
  /** named by the provider beside the audio, null when it says nothing */
  costRub: number | null;
  usage?: CompletionUsage | undefined;
}

async function synthesise(
  role: RoleClient,
  speech: { text: string; voice: string; speed: number },
  signal: AbortSignal | undefined,
): Promise<Spoken> {
  const own = role.adapter.speech;
  if (own) {
    const spoken = await own(role.connection, { ...speech, model: role.model, signal });
    return { ...spoken, costRub: null };
  }
  const format = role.adapter.speechFormat ? role.adapter.speechFormat(role.model) : "opus";
  if (format === null) throw new AppError(AiErrors.VOICE_SYNTHESIS_UNSUPPORTED);
  const response = await role.client.audio.speech.create(
    {
      model: role.model,
      voice: speech.voice,
      input: speech.text,
      speed: speech.speed,
      response_format: format,
    },
    signal ? { signal } : {},
  );
  return {
    audio: new Uint8Array(await response.arrayBuffer()),
    costRub: headerCost(role, response),
  };
}

/** Text to speech with the `tts` role: the provider's own synthesis or `/audio/speech`, Ogg Opus, MP3 or WAV */
export async function speak(
  role: RoleClient,
  meter: UsageMeter,
  speech: { text: string; voice: string; speed: number },
  signal?: AbortSignal,
): Promise<Uint8Array> {
  try {
    const spoken = await role.slot(signal, () => synthesise(role, speech, signal));
    if (spoken.costRub !== null) await meter.addPriced(role, spoken.costRub);
    else if (spoken.usage) await meter.add(role, spoken.usage);
    else await meter.recordUnknown(role);
    return spoken.audio;
  } catch (error: unknown) {
    if (signal?.aborted) throw error;
    throw toAiError(error);
  }
}
