import { z } from "zod";
import { authHeaders, type CoreProvider, requestJson } from "../adapter.ts";
import { type ModelOption } from "../model-traits.ts";
import { amount, bareModel, byId, roublePrices, roublesPerSecond } from "./listing.ts";

// list has prices in roubles with VAT, no cost or balance: https://cloud.ru/docs/foundation-models/ug/index, read on 2026-12-04

const MetadataSchema = z.object({
  type: z.string().catch(""),
  input_modalities: z.array(z.string()).catch([]),
  /** roubles per million tokens */
  prompt_tokens_cost: amount,
  /** roubles per million tokens; of a recognition model, per second of the recording */
  generated_tokens_cost: amount,
  cache_read_tokens_cost: amount,
  is_billable: z.boolean().catch(true),
});

const ModelsSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      context_length: z.number().int().positive().nullish().catch(undefined),
      function_calling: z.boolean().nullish().catch(undefined),
      reasoning: z.boolean().nullish().catch(undefined),
      metadata: MetadataSchema,
    }),
  ),
});

type Listed = z.output<typeof ModelsSchema>["data"][number];

const CHAT: ReadonlySet<string> = new Set(["llm", "image+text-to-text"]);
const RECOGNITION = "audio-to-text";

function pricesOf({ metadata }: Listed): ModelOption["prices"] {
  const { is_billable: billable, type } = metadata;
  const input = billable ? metadata.prompt_tokens_cost : 0;
  const output = billable ? metadata.generated_tokens_cost : 0;
  // two zeros of a model that is billed mean the list does not know its price
  if (billable && !input && !output) return undefined;
  if (type === RECOGNITION) return output === undefined ? undefined : roublesPerSecond(output);
  return roublePrices(input, output, metadata.cache_read_tokens_cost);
}

function modelOf(listed: Listed): ModelOption {
  const prices = pricesOf(listed);
  const base = { ...bareModel(listed.id), ...(prices && { prices }) };
  if (listed.metadata.type === RECOGNITION) return { ...base, stt: true };
  return {
    ...base,
    vision: listed.metadata.input_modalities.includes("image"),
    tools: listed.function_calling ?? null,
    reasoning: listed.reasoning ?? null,
    ...(listed.context_length && { contextTokens: listed.context_length }),
  };
}

export const cloudRu: CoreProvider = {
  id: "cloudru",
  label: "Cloud.ru Foundation Models",
  group: "russia",
  baseUrl: "https://foundation-models.api.cloud.ru/v1",
  keysUrl: "https://console.cloud.ru",
  editableUrl: false,
  // its speech synthesis speaks only over the realtime protocol
  speechFormat: () => null,
  async listModels(connection) {
    const { data } = ModelsSchema.parse(
      await requestJson(
        connection,
        `${connection.baseUrl}/models`,
        authHeaders(cloudRu, connection.apiKey),
      ),
    );
    return data
      .filter(({ metadata }) => CHAT.has(metadata.type) || metadata.type === RECOGNITION)
      .map(modelOf)
      .toSorted(byId);
  },
};
