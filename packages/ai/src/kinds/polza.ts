import { z } from "zod";
import {
  authHeaders,
  type CoreProvider,
  reasoningEffortThinking,
  requestJson,
} from "../adapter.ts";
import { type ModelOption } from "../model-traits.ts";
import { amount, bareModel, byId, roublePrices, roublesPerSecond, rub } from "./listing.ts";

// cost and cost_rub in usage are what was charged: https://polza.ai/docs/llms.txt, read on 2026-12-04

const PricingSchema = z.object({
  prompt_per_million: amount,
  completion_per_million: amount,
  input_cache_read_per_million: amount,
  stt_per_minute: amount,
  currency: z.string().optional().catch(undefined),
});

const ModelsSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      type: z.string().catch(""),
      architecture: z.object({ input_modalities: z.array(z.string()).catch([]) }).nullish(),
      context_length: z.number().int().positive().nullish().catch(undefined),
      supported_parameters: z.array(z.string()).nullish().catch(undefined),
      top_provider: z.object({ pricing: PricingSchema.nullish() }).nullish(),
    }),
  ),
});

type Listed = z.output<typeof ModelsSchema>["data"][number];

const BalanceSchema = z.object({ amount: z.coerce.number(), available: z.coerce.number() });

// embeddings, video, music and the rest have no role in the hub
const SERVED: ReadonlySet<string> = new Set(["chat", "image", "tts", "stt"]);

function pricesOf(listed: Listed): ModelOption["prices"] {
  const pricing = listed.top_provider?.pricing;
  // the list says what its prices are in, and only roubles are expected of it
  if (!pricing || pricing.currency !== "RUB") return undefined;
  if (pricing.stt_per_minute !== undefined) return roublesPerSecond(pricing.stt_per_minute / 60);
  return roublePrices(
    pricing.prompt_per_million,
    pricing.completion_per_million,
    pricing.input_cache_read_per_million,
  );
}

function modelOf(listed: Listed): ModelOption {
  const prices = pricesOf(listed);
  const base = { ...bareModel(listed.id), ...(prices && { prices }) };
  if (listed.type !== "chat") return { ...base, stt: listed.type === "stt" };
  const input = listed.architecture?.input_modalities ?? [];
  const parameters = listed.supported_parameters;
  return {
    ...base,
    vision: input.includes("image"),
    audio: input.includes("audio"),
    pdf: input.includes("file"),
    ...(parameters && {
      tools: parameters.includes("tools"),
      reasoning: parameters.includes("reasoning"),
    }),
    ...(listed.context_length && { contextTokens: listed.context_length }),
  };
}

export const polza: CoreProvider = {
  id: "polza",
  label: "Polza.ai",
  group: "russia",
  baseUrl: "https://polza.ai/api/v1",
  keysUrl: "https://polza.ai/dashboard",
  editableUrl: false,
  reportsCost: true,
  costCurrency: "RUB",
  webSearch: "openrouter",
  thinking: reasoningEffortThinking,
  async listModels(connection) {
    const { data } = ModelsSchema.parse(
      await requestJson(
        connection,
        `${connection.baseUrl}/models`,
        authHeaders(polza, connection.apiKey),
      ),
    );
    return data
      .filter((model) => SERVED.has(model.type))
      .map(modelOf)
      .toSorted(byId);
  },
  async balance(connection) {
    // only the second version of the method says how much may be spent
    const url = new URL("../v2/balance", `${connection.baseUrl}/`);
    const { amount: total, available } = BalanceSchema.parse(
      await requestJson(connection, url, authHeaders(polza, connection.apiKey)),
    );
    return {
      available: available > 0,
      lines: [
        `${rub(available)} available`,
        ...(total === available ? [] : [`${rub(total)} on the balance`]),
      ],
    };
  },
};
