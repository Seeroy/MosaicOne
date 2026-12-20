import { z } from "zod";
import { authHeaders, type CoreProvider, requestJson } from "../adapter.ts";
import { type ModelOption } from "../model-traits.ts";
import { amount, bareModel, byId, roublePrices, rub } from "./listing.ts";
import { CHARACTERS_CHECKED_ON, PRICED_BY_CHARACTERS } from "./vsegpt-by-characters.ts";

// prices per 1000 tokens in roubles, no cost in answers: https://vsegpt.ru/Docs/API, read on 2026-12-04

const ModelsSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      pricing: z.object({ prompt: amount, completion: amount }).optional().catch(undefined),
      context_length: z.coerce.number().int().positive().optional().catch(undefined),
      features: z.array(z.string()).catch([]),
    }),
  ),
});

type Listed = z.output<typeof ModelsSchema>["data"][number];

const BalanceSchema = z.object({ data: z.object({ credits: z.coerce.number() }) });

// embeddings, video, music and the site's own tools have no role in the hub
const UNSERVED = /^(emb|img2img|img2vid|txt2vid|tta|txt2sng|dec)-|^utils/;
const NOT_CHAT = /^(stt|tts|img)-/;

function pricesOf({ id, pricing }: Listed): ModelOption["prices"] {
  // the list does not say which models are billed by characters, and their numbers are not token prices
  if (PRICED_BY_CHARACTERS.has(id) || !pricing) return undefined;
  const { prompt, completion } = pricing;
  if (prompt === undefined || completion === undefined) return undefined;
  return roublePrices(prompt * 1000, completion * 1000);
}

function modelOf(listed: Listed): ModelOption {
  const { id, features } = listed;
  if (NOT_CHAT.test(id)) return { ...bareModel(id), stt: id.startsWith("stt-") };
  const prices = pricesOf(listed);
  return {
    ...bareModel(id),
    vision: id.startsWith("vis-") || features.includes("vision"),
    audio: features.includes("audioinput"),
    tools: features.includes("tools"),
    ...(listed.context_length && { contextTokens: listed.context_length }),
    // which prices are per token rests on a list of the core, so they carry its day
    ...(prices && { prices: { ...prices, asOf: CHARACTERS_CHECKED_ON } }),
  };
}

export const vseGpt: CoreProvider = {
  id: "vsegpt",
  label: "VseGPT",
  group: "russia",
  baseUrl: "https://api.vsegpt.ru/v1",
  keysUrl: "https://vsegpt.ru",
  editableUrl: false,
  // the basic tariff takes one request a second
  limits: { requestsPerMinute: 60, concurrency: 1 },
  speechFormat: () => "mp3",
  async listModels(connection) {
    const { data } = ModelsSchema.parse(
      await requestJson(
        connection,
        `${connection.baseUrl}/models`,
        authHeaders(vseGpt, connection.apiKey),
      ),
    );
    return data
      .filter(({ id }) => !UNSERVED.test(id))
      .map(modelOf)
      .toSorted(byId);
  },
  async balance(connection) {
    const { data } = BalanceSchema.parse(
      await requestJson(
        connection,
        `${connection.baseUrl}/balance`,
        authHeaders(vseGpt, connection.apiKey),
      ),
    );
    return { available: data.credits > 0, lines: [rub(data.credits)] };
  },
};
