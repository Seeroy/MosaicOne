import { z } from "zod";
import { authHeaders, type CoreProvider, requestJson } from "../adapter.ts";
import { type ModelOption } from "../model-traits.ts";
import { bareModel, byId, roublePrices } from "./listing.ts";

// folder goes as the project, ids only in the list: https://aistudio.yandex.ru/docs/ru/ai-studio/concepts/generation/models

interface Known {
  contextTokens: number;
  /** roubles per 1000 tokens with VAT: input, cached input, output */
  perThousand: readonly [number, number, number];
  vision?: boolean;
}

// no API names prices, read from https://aistudio.yandex.ru/docs/ru/ai-studio/pricing
const PRICED_ON = "2026-12-04";
const KNOWN: Readonly<Record<string, Known>> = {
  "aliceai-llm": { contextTokens: 131_072, perThousand: [0.5, 0.5, 1.2] },
  "aliceai-llm-flash": { contextTokens: 65_536, perThousand: [0.1, 0.025, 0.2] },
  "yandexgpt-5.1": { contextTokens: 32_768, perThousand: [0.8, 0.8, 0.8] },
  "yandexgpt-5-pro": { contextTokens: 32_768, perThousand: [1.2, 1.2, 1.2] },
  "glm-5.4": { contextTokens: 262_144, perThousand: [0.6, 0.075, 1.2] },
  "deepseek-v4.1-flash": { contextTokens: 1_048_576, perThousand: [0.3, 0.075, 0.5] },
  "qwen3.6-35b-a3b": { contextTokens: 262_144, perThousand: [0.2, 0.05, 0.3], vision: true },
};

const IMAGE_MODEL = "aliceai-image-art-3.0";
const IMAGE_PROMPT_CHARS = 500;
const TEXT_SCHEME = "gpt://";
const IMAGE_SCHEME = "art://";

const ModelsSchema = z.object({ data: z.array(z.object({ id: z.string() })) });

function modelOf(id: string): ModelOption {
  if (!id.startsWith(TEXT_SCHEME)) return bareModel(id);
  // gpt://<folder>/<model>/<version>
  const known = KNOWN[id.slice(TEXT_SCHEME.length).split("/")[1] ?? ""];
  if (!known) return bareModel(id);
  const [input, cached, output] = known.perThousand;
  const prices = roublePrices(input * 1000, output * 1000, cached * 1000);
  return {
    ...bareModel(id),
    vision: known.vision ?? false,
    tools: true,
    contextTokens: known.contextTokens,
    ...(prices && { prices: { ...prices, asOf: PRICED_ON } }),
  };
}

export const yandex: CoreProvider = {
  id: "yandex",
  label: "Yandex AI Studio",
  group: "russia",
  baseUrl: "https://ai.api.cloud.yandex.net/v1",
  keysUrl: "https://aistudio.yandex.ru",
  editableUrl: false,
  params: [
    {
      key: "folderId",
      label: "Folder ID",
      hint: "the id of the Yandex Cloud folder the key works in",
      pattern: /^[a-z0-9-]{3,64}$/,
    },
  ],
  authHeaders: (apiKey, params) => {
    const folder = params?.["folderId"];
    return { Authorization: `Api-Key ${apiKey}`, ...(folder && { "OpenAI-Project": folder }) };
  },
  speechFormat: () => null,
  sttFormats: [],
  // the picture method takes a short prompt and answers in base64 without being asked
  imageRequest: ({ prompt }) => ({ prompt: prompt.slice(0, IMAGE_PROMPT_CHARS) }),
  async listModels(connection) {
    const { data } = ModelsSchema.parse(
      await requestJson(
        connection,
        `${connection.baseUrl}/models`,
        authHeaders(yandex, connection.apiKey, connection.params),
      ),
    );
    const listed = data
      .map(({ id }) => id)
      .filter((id) => id.startsWith(TEXT_SCHEME) || id.startsWith(IMAGE_SCHEME));
    const folder = connection.params?.["folderId"];
    const draws = listed.some((id) => id.startsWith(IMAGE_SCHEME));
    const extra = folder && !draws ? [`${IMAGE_SCHEME}${folder}/${IMAGE_MODEL}`] : [];
    return [...listed, ...extra].map(modelOf).toSorted(byId);
  },
};
