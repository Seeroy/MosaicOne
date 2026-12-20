import { z } from "zod";
import { authHeaders, type CoreProvider, requestJson } from "../adapter.ts";
import { type ModelOption } from "../model-traits.ts";
import { guessModel } from "../heuristics.ts";
import { geminiSpeech, geminiTranscribe } from "./gemini-media.ts";
import { bareModel, byId } from "./listing.ts";

// no prices or balance, audio goes via gemini-media.ts: https://aistudio.google.com/docs/openai, read on 2026-12-04

const ModelsSchema = z.object({ data: z.array(z.object({ id: z.string() })) });

// embeddings and live models answer through APIs the hub does not speak
const UNSERVED = /(embedding|aqa|-live|native-audio|veo|lyria|robotics)/;
const DRAWS = /(image|imagen)/;
const SPEAKS = /-tts/;
const THINKS = /^gemini-(2\.5|[3-9])/;

function modelOf(id: string): ModelOption {
  if (!id.startsWith("gemini") && !id.startsWith("gemma")) return bareModel(id);
  if (SPEAKS.test(id)) return { ...bareModel(id), tools: false, speaks: true };
  if (DRAWS.test(id)) return { ...guessModel(id), tools: false };
  const gemini = id.startsWith("gemini");
  return {
    ...guessModel(id),
    vision: true,
    audio: gemini,
    ...(gemini && { tools: true, reasoning: THINKS.test(id) }),
  };
}

export const gemini: CoreProvider = {
  id: "gemini",
  label: "Google Gemini",
  group: "abroad",
  baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
  keysUrl: "https://aistudio.google.com/apikey",
  editableUrl: false,
  // reasoning cannot be switched off from Gemini 3 on, so `off` is not offered
  thinking: {
    levels: ["low", "medium", "high"],
    extras: (level) => (level === "on" || level === "off" ? {} : { reasoning_effort: level }),
  },
  audioFormats: ["wav"],
  transcribe: geminiTranscribe,
  speech: geminiSpeech,
  imageRequest: ({ prompt }) => ({ prompt, n: 1, response_format: "b64_json" }),
  // documented by Google for a call another model made
  unsignedToolCall: { google: { thought_signature: "skip_thought_signature_validator" } },
  async listModels(connection) {
    const { data } = ModelsSchema.parse(
      await requestJson(
        connection,
        `${connection.baseUrl}/models`,
        authHeaders(gemini, connection.apiKey),
      ),
    );
    return data
      .map(({ id }) => id.replace(/^models\//, ""))
      .filter((id) => !UNSERVED.test(id))
      .map(modelOf)
      .toSorted(byId);
  },
};
