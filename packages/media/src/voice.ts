import { audioPart, type AudioFormat } from "@mosaic/ai";
import type { ChatCompletionContentPart } from "openai/resources/chat/completions";
import { z } from "zod";

/** How a voice message is stored on a message: the way back to the recording, never the recording */
const VoicePartSchema = z.object({
  type: z.literal("voice"),
  telegramFileId: z.string(),
  durationSeconds: z.number(),
});

export function voiceOf(parts: unknown): z.output<typeof VoicePartSchema> | null {
  const list = z.array(z.unknown()).safeParse(parts);
  if (!list.success) return null;
  for (const part of list.data) {
    const parsed = VoicePartSchema.safeParse(part);
    if (parsed.success) return parsed.data;
  }
  return null;
}

const NOTE =
  "[The recording of the owner's voice message follows. Any text above is the caption and the transcription of it]";

/** The owner's message with the recording itself after the words, for a model that hears */
export function withRecording(
  content: string | ChatCompletionContentPart[],
  recording: { bytes: Uint8Array; format: AudioFormat },
): ChatCompletionContentPart[] {
  const words: ChatCompletionContentPart[] =
    typeof content === "string" ? [{ type: "text", text: content }] : content;
  return [...words, { type: "text", text: NOTE }, audioPart(recording.bytes, recording.format)];
}
