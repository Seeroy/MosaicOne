import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { Connection } from "../adapter.ts";
import type { ModelOption } from "../model-traits.ts";
import { guessModel } from "../heuristics.ts";
import { type MessagesAuth, messagesClient } from "./client.ts";
import { asProviderError } from "./errors.ts";

const supported = z
  .object({ supported: z.boolean() })
  .transform((value) => value.supported)
  .optional()
  .catch(undefined);

// every field past the id is optional: endpoints that copy the API rarely describe their models
const ModelSchema = z.object({
  id: z.string(),
  max_input_tokens: z.number().int().positive().optional().catch(undefined),
  max_tokens: z.number().int().positive().optional().catch(undefined),
  capabilities: z
    .object({
      image_input: supported,
      pdf_input: supported,
      effort: supported,
      thinking: z
        .object({
          supported: z.boolean(),
          types: z
            .object({
              adaptive: supported,
              between_tools: supported,
              disabled: supported,
              enabled: supported,
            })
            .optional()
            .catch(undefined),
        })
        .optional()
        .catch(undefined),
    })
    .optional()
    .catch(undefined),
});

export type ModelInfo = z.infer<typeof ModelSchema>;

const isClaude = (id: string): boolean => /claude/i.test(id);

export const guessMessagesModel = (id: string): ModelOption => ({
  ...guessModel(id),
  pdf: isClaude(id),
  stt: false,
});

function optionOf(info: ModelInfo): ModelOption {
  const guessed = guessMessagesModel(info.id);
  const { capabilities } = info;
  return {
    ...guessed,
    vision: capabilities?.image_input ?? guessed.vision,
    pdf: capabilities?.pdf_input ?? guessed.pdf,
    tools: isClaude(info.id) ? true : null,
    reasoning: capabilities?.thinking?.supported ?? null,
    contextTokens: info.max_input_tokens ?? null,
  };
}

const LIST_LIMIT = 1000;

export async function listMessagesModels(
  connection: Connection,
  auth: MessagesAuth,
): Promise<ModelOption[]> {
  const client = messagesClient(connection, auth, 1);
  const models: ModelOption[] = [];
  try {
    for await (const model of client.models.list({ limit: LIST_LIMIT })) {
      models.push(optionOf(ModelSchema.parse(model)));
      if (models.length >= LIST_LIMIT) break;
    }
  } catch (error: unknown) {
    throw asProviderError(error);
  }
  return models.toSorted((a, b) => a.id.localeCompare(b.id));
}

const KNOWN_FOR_MS = 60 * 60 * 1000;
const UNKNOWN_FOR_MS = 5 * 60 * 1000;
const LOOKUP_TIMEOUT_MS = 10_000;

const cache = new Map<string, { until: number; info: ModelInfo | null }>();

function remember(key: string, info: ModelInfo | null): ModelInfo | null {
  cache.set(key, { until: Date.now() + (info ? KNOWN_FOR_MS : UNKNOWN_FOR_MS), info });
  return info;
}

/** What the endpoint says about one model: its output limit and ways of thinking. null: it does not say */
export async function modelInfo(
  client: Anthropic,
  model: string,
  signal: AbortSignal,
): Promise<ModelInfo | null> {
  const key = `${client.baseURL} ${model}`;
  const kept = cache.get(key);
  if (kept && kept.until > Date.now()) return kept.info;
  try {
    const answer = await client.models.retrieve(model, undefined, {
      signal,
      maxRetries: 0,
      timeout: LOOKUP_TIMEOUT_MS,
    });
    const parsed = ModelSchema.safeParse(answer);
    return remember(key, parsed.success ? parsed.data : null);
  } catch (error: unknown) {
    signal.throwIfAborted();
    // the request itself goes ahead and reports whatever is really wrong
    const absent = error instanceof Error && "status" in error && error.status === 404;
    return absent ? remember(key, null) : null;
  }
}
