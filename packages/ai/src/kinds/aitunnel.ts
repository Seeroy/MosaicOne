import { z } from "zod";
import { authHeaders, type CoreProvider, requestJson } from "../adapter.ts";
import { type ModelOption } from "../model-traits.ts";
import { amount, bareModel, byId, roublePrices, roublesPerSecond, rub } from "./listing.ts";

// prices in roubles, usage.cost_rub and cost-rub header: https://aitunnel.ru/docs, read on 2026-12-04

const EntrySchema = z.object({
  modalities: z.object({ input: z.array(z.string()).catch([]) }).optional(),
  context_size: z.number().int().positive().optional().catch(undefined),
  // the base tier: a request past a threshold of the list costs more, and the answer reports what it did cost
  prompt_cost: amount,
  completion_cost: amount,
  /** the share taken off a token read from the cache */
  cache_discount: amount,
  /** roubles per minute of recognition */
  duration_cost: amount,
});

const section = z.record(z.string(), EntrySchema).catch({});

const CatalogSchema = z.object({
  chat: z.record(z.string(), EntrySchema),
  images: section,
  speech: section,
  transcriptions: section,
});

type Entry = z.output<typeof EntrySchema>;

const BalanceSchema = z.object({ balance: z.number(), budget: z.number().optional() });

function chatModel([id, entry]: [string, Entry]): ModelOption {
  const input = entry.modalities?.input ?? [];
  const { prompt_cost: prompt, cache_discount: discount } = entry;
  const cached =
    prompt === undefined || discount === undefined || discount > 1
      ? undefined
      : prompt * (1 - discount);
  const prices = roublePrices(prompt, entry.completion_cost, cached);
  return {
    ...bareModel(id),
    vision: input.includes("image"),
    audio: input.includes("audio"),
    pdf: input.includes("file"),
    ...(entry.context_size && { contextTokens: entry.context_size }),
    ...(prices && { prices }),
  };
}

const transcriber = ([id, entry]: [string, Entry]): ModelOption => ({
  ...bareModel(id),
  stt: true,
  ...(entry.duration_cost !== undefined && {
    prices: roublesPerSecond(entry.duration_cost / 60),
  }),
});

export const aiTunnel: CoreProvider = {
  id: "aitunnel",
  label: "AITunnel",
  group: "russia",
  baseUrl: "https://api.aitunnel.ru/v1",
  keysUrl: "https://aitunnel.ru/panel",
  editableUrl: false,
  reportsCost: true,
  costCurrency: "RUB",
  costHeader: "cost-rub",
  // a server tool of its own in chat completions, https://aitunnel.ru/docs/web-search, read on 2026-12-04
  webSearch: "aitunnel",
  // only the first OpenAI voices answer in Opus here
  speechFormat: (model) => (/(^|\/)tts-1/.test(model) ? "opus" : "mp3"),
  async listModels(connection) {
    // /v1/models gives bare ids, the catalogue beside it says the rest
    const catalog = CatalogSchema.parse(
      await requestJson(
        connection,
        new URL("/public/aitunnel/models", connection.baseUrl),
        authHeaders(aiTunnel, connection.apiKey),
      ),
    );
    return [
      ...Object.entries(catalog.chat).map(chatModel),
      ...Object.keys(catalog.images).map(bareModel),
      ...Object.keys(catalog.speech).map(bareModel),
      ...Object.entries(catalog.transcriptions).map(transcriber),
    ].toSorted(byId);
  },
  async balance(connection) {
    const { balance, budget } = BalanceSchema.parse(
      await requestJson(
        connection,
        `${connection.baseUrl}/aitunnel/balance`,
        authHeaders(aiTunnel, connection.apiKey),
      ),
    );
    return {
      available: balance > 0 && (budget === undefined || budget > 0),
      lines: [rub(balance), ...(budget === undefined ? [] : [`${rub(budget)} left to this key`])],
    };
  },
};
