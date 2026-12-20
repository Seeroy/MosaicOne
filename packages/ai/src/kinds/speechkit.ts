import { AppError } from "@mosaic/core";
import { z } from "zod";
import type { Connection, CoreProvider } from "../adapter.ts";
import { readOggOpus } from "../audio.ts";
import { AiErrors } from "../errors.ts";
import { guessModel } from "../heuristics.ts";
import { OPENAI_DEFAULT_VOICE, refusal, roublesPerSecond } from "./listing.ts";

// service account key goes as Api-Key, v1 synthesis and synchronous recognition only

const MODEL = "speechkit-v1";
const SYNTHESIS_HOST = "tts.api.cloud.yandex.net";
const RECOGNITION_HOST = "stt.api.cloud.yandex.net";
// the limits of synchronous recognition, besides one channel
const MAX_BYTES = 1024 * 1024;
const MAX_SECONDS = 30;
// billed per started 15 s in roubles with VAT: https://aistudio.yandex.ru/docs/ru/speechkit/pricing
const PRICED_ON = "2026-12-04";
const UNIT_SECONDS = 15;
const UNIT_RUB = 0.1626;
const RecognitionSchema = z.object({ result: z.string() });
const DEFAULT_VOICE = "alena";
const ENGLISH_VOICE = "john";

/** Yandex recognises on a host of its own, a proxy of the owner serves both */
function recognitionUrl(connection: Connection, language: "ru" | "en"): URL {
  const base = new URL(connection.baseUrl);
  if (base.hostname === SYNTHESIS_HOST) base.hostname = RECOGNITION_HOST;
  const url = new URL(`${base.toString().replace(/\/$/, "")}/speech/v1/stt:recognize`);
  url.search = new URLSearchParams({
    topic: "general",
    format: "oggopus",
    lang: language === "en" ? "en-US" : "ru-RU",
  }).toString();
  return url;
}

/** Throws before anything is sent when the synchronous API would refuse the recording, else its length */
function checkRecording(audio: Uint8Array): number {
  const info = readOggOpus(audio);
  if (info === null || info.channels !== 1) throw new AppError(AiErrors.VOICE_FORMAT_UNSUPPORTED);
  if (audio.byteLength > MAX_BYTES || info.seconds > MAX_SECONDS)
    throw new AppError(AiErrors.VOICE_TOO_LONG, { params: { seconds: MAX_SECONDS } });
  return info.seconds;
}

export const speechKit: CoreProvider = {
  id: "speechkit",
  group: "russia",
  label: "Yandex SpeechKit",
  baseUrl: "https://tts.api.cloud.yandex.net",
  keysUrl: "https://console.yandex.cloud",
  editableUrl: true,
  authHeaders: (apiKey) => ({ Authorization: `Api-Key ${apiKey}` }),
  // the one name stands for both recognition and synthesis
  listModels: async () => [
    {
      ...guessModel(MODEL),
      stt: true,
      prices: { ...roublesPerSecond(UNIT_RUB / UNIT_SECONDS), asOf: PRICED_ON },
    },
  ],
  async speech(connection, request) {
    const voice = request.voice === OPENAI_DEFAULT_VOICE ? DEFAULT_VOICE : request.voice;
    const response = await connection.fetch(`${connection.baseUrl}/speech/v1/tts:synthesize`, {
      method: "POST",
      headers: {
        Authorization: `Api-Key ${connection.apiKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        text: request.text,
        voice,
        speed: String(request.speed),
        lang: voice === ENGLISH_VOICE ? "en-US" : "ru-RU",
        // Ogg Opus is what Telegram takes as a voice message
        format: "oggopus",
      }).toString(),
      signal: request.signal ?? AbortSignal.timeout(connection.timeoutMs),
    });
    if (!response.ok) throw await refusal(response);
    return { audio: new Uint8Array(await response.arrayBuffer()) };
  },
  async transcribe(connection, request) {
    const seconds = checkRecording(request.audio);
    const response = await connection.fetch(recognitionUrl(connection, request.language), {
      method: "POST",
      headers: { Authorization: `Api-Key ${connection.apiKey}` },
      body: new Uint8Array(request.audio),
      signal: request.signal ?? AbortSignal.timeout(connection.timeoutMs),
    });
    if (!response.ok) throw await refusal(response);
    const { result } = RecognitionSchema.parse(await response.json());
    // an empty recording is billed as one unit too
    const units = Math.max(Math.ceil(seconds / UNIT_SECONDS), 1);
    return { text: result.trim(), costRub: units * UNIT_RUB, billedSeconds: units * UNIT_SECONDS };
  },
};
