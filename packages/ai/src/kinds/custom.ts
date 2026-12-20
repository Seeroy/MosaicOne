import {
  authHeaders,
  type CoreProvider,
  reasoningEffortThinking,
  requestJson,
} from "../adapter.ts";
import { guessModel } from "../heuristics.ts";
import { modelsFromList } from "./model-list.ts";

/** Any OpenAI-compatible endpoint: the owner types the address and the model name */
export const custom: CoreProvider = {
  id: "custom",
  group: "custom",
  label: "OpenAI-compatible",
  baseUrl: null,
  editableUrl: true,
  // most OpenAI-compatible routers pass reasoning_effort on; it is sent only when the owner picks a level
  thinking: reasoningEffortThinking,
  // routers that copy OpenRouter also say what each model sees and how much it holds
  async listModels(connection) {
    const body = await requestJson(
      connection,
      `${connection.baseUrl}/models`,
      authHeaders(custom, connection.apiKey),
    );
    return modelsFromList(body, guessModel);
  },
};
