import { readOggOpus, sniffAudio, type UsageRecord, type UsageSink } from "@mosaic/ai";
import { IMAGE_TOKENS } from "../context.ts";

// estimate for providers that count no tokens, so token limits still mean something

// the rate Gemini documents for audio, others are of the same order
const TOKENS_PER_SECOND_HEARD = 32;
// speech runs at two or three words a second
const TOKENS_PER_SECOND_SAID = 4;
// voice of Telegram and of a browser takes about this much, used when a recording does not tell its length
const COMPRESSED_BYTES_PER_SECOND = 4000;
const WAV_BYTE_RATE_AT = 28;
const WAV_HEADER = 44;
/** a description transcribes the text of a picture, so it is longer than a short answer */
const DESCRIPTION_TOKENS = 400;

export interface Tokens {
  promptTokens: number;
  completionTokens: number;
}

/** Four Latin characters to a token, two of Cyrillic and the like */
export function textTokens(text: string): number {
  const wide = text.match(/[\u0080-\uffff]/g)?.length ?? 0;
  return Math.ceil((text.length - wide) / 4 + wide / 2);
}

/** The length of a recording: read from Ogg Opus and WAV, else guessed from the size */
export function recordingSeconds(bytes: Uint8Array): number {
  const ogg = readOggOpus(bytes);
  if (ogg) return ogg.seconds;
  if (sniffAudio(bytes) === "wav" && bytes.byteLength > WAV_HEADER) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const rate = view.getUint32(WAV_BYTE_RATE_AT, true);
    if (rate > 0) return (bytes.byteLength - WAV_HEADER) / rate;
  }
  return bytes.byteLength / COMPRESSED_BYTES_PER_SECOND;
}

export const recordingTokens = (seconds: number, transcript?: string): Tokens => ({
  promptTokens: Math.max(Math.ceil(seconds * TOKENS_PER_SECOND_HEARD), 1),
  completionTokens:
    transcript === undefined ? Math.ceil(seconds * TOKENS_PER_SECOND_SAID) : textTokens(transcript),
});

export const descriptionTokens = (description?: string): Tokens => ({
  promptTokens: IMAGE_TOKENS,
  completionTokens: description === undefined ? DESCRIPTION_TOKENS : textTokens(description),
});

export const drawingTokens = (prompt: string): Tokens => ({
  promptTokens: textTokens(prompt),
  completionTokens: IMAGE_TOKENS,
});

export const totalOf = ({ promptTokens, completionTokens }: Tokens): number =>
  promptTokens + completionTokens;

/** rows without tokens wait for the answer to be estimated, flush must always run so none is lost */
export function estimatingSink(sink: UsageSink): {
  sink: UsageSink;
  flush(estimate: Tokens): Promise<void>;
} {
  const waiting: UsageRecord[] = [];
  return {
    sink: {
      record: async (entry) => {
        if (entry.promptTokens + entry.completionTokens > 0) return sink.record(entry);
        waiting.push(entry);
      },
    },
    flush: async (estimate) => {
      for (const entry of waiting.splice(0)) await sink.record({ ...entry, ...estimate });
    },
  };
}
