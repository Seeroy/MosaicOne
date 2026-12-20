import { z } from "zod";
import {
  authHeaders,
  type Connection,
  type CoreProvider,
  reasoningEffortThinking,
  requestJson,
} from "../adapter.ts";
import { type ModelOption } from "../model-traits.ts";
import { guessModel } from "../heuristics.ts";
import { bareModel, byId, OPENAI_DEFAULT_VOICE, refusal } from "./listing.ts";

// recognition takes only WAV, so Telegram and browser voice is not heard: https://docs.ollama.com/api/openai-compatibility

const ModelsSchema = z.object({ data: z.array(z.object({ id: z.string() })).nullable() });

const ShowSchema = z.object({
  capabilities: z.array(z.string()).optional(),
  /** the Modelfile parameters as text, one to a line */
  parameters: z.string().optional(),
});

const MAX_MODELS = 100;
const AT_ONCE = 4;
// a model of the cloud of Ollama runs elsewhere and is paid for
const CLOUD = /[-:]cloud$/;
const FREE = { inputPerM: 0, cachedPerM: 0, outputPerM: 0 };

/** only the Modelfile window counts, training length says nothing */
function contextOf(parameters: string | undefined): number | null {
  const set = /^num_ctx\s+(\d+)/m.exec(parameters ?? "")?.[1];
  return set ? Number(set) : null;
}

async function describe(connection: Connection, id: string): Promise<ModelOption | null> {
  const priced = CLOUD.test(id) ? {} : { prices: FREE };
  let shown: z.output<typeof ShowSchema>;
  try {
    shown = ShowSchema.parse(
      await requestJson(
        connection,
        // the native API stands beside /v1
        `${connection.baseUrl.replace(/\/v1$/, "")}/api/show`,
        authHeaders(ollama, connection.apiKey),
        { body: { model: id } },
      ),
    );
  } catch {
    // an older server or a proxy that serves /v1 alone: the name is all there is
    return { ...guessModel(id), ...priced };
  }
  const able = shown.capabilities;
  if (!able) return { ...guessModel(id), ...priced };
  const hears = able.includes("audio");
  if (able.includes("speech")) return { ...bareModel(id), tools: false, speaks: true, ...priced };
  // embedding models have no role in the hub
  if (!able.includes("completion") && !hears) return null;
  return {
    ...bareModel(id),
    vision: able.includes("vision"),
    audio: hears,
    stt: hears,
    tools: able.includes("tools"),
    reasoning: able.includes("thinking"),
    contextTokens: contextOf(shown.parameters),
    ...priced,
  };
}

export const ollama: CoreProvider = {
  id: "ollama",
  label: "Ollama",
  group: "local",
  baseUrl: "http://localhost:11434/v1",
  editableUrl: true,
  keyOptional: true,
  privateAddress: true,
  // a key matters only to a proxy the owner put in front
  authHeaders: (apiKey): Record<string, string> =>
    apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
  thinking: reasoningEffortThinking,
  audioFormats: ["wav"],
  sttFormats: ["wav"],
  async speech(connection, request) {
    const response = await connection.fetch(`${connection.baseUrl}/audio/speech`, {
      method: "POST",
      headers: {
        ...(connection.apiKey && { Authorization: `Bearer ${connection.apiKey}` }),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: request.model,
        input: request.text,
        response_format: "wav",
        // an unknown voice is refused, and the default of the hub is a name of OpenAI
        ...(request.voice !== OPENAI_DEFAULT_VOICE && { voice: request.voice }),
      }),
      signal: request.signal ?? AbortSignal.timeout(connection.timeoutMs),
    });
    if (!response.ok) throw await refusal(response);
    const audio = new Uint8Array(await response.arrayBuffer());
    // a model at home costs nothing, and a row of zero tokens says so
    return {
      audio,
      ...(!CLOUD.test(request.model) && {
        usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
      }),
    };
  },
  async listModels(connection) {
    const { data } = ModelsSchema.parse(
      await requestJson(
        connection,
        `${connection.baseUrl}/models`,
        authHeaders(ollama, connection.apiKey),
      ),
    );
    const ids = (data ?? []).slice(0, MAX_MODELS).map(({ id }) => id);
    const models: ModelOption[] = [];
    for (let at = 0; at < ids.length; at += AT_ONCE) {
      const described = await Promise.all(
        ids.slice(at, at + AT_ONCE).map((id) => describe(connection, id)),
      );
      models.push(...described.filter((model) => model !== null));
    }
    return models.toSorted(byId);
  },
};
