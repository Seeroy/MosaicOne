import { reasoningEffortThinking, type CoreProvider } from "../adapter.ts";
import { guessModel } from "../heuristics.ts";

export const openAi: CoreProvider = {
  id: "openai",
  group: "abroad",
  label: "OpenAI",
  baseUrl: "https://api.openai.com/v1",
  keysUrl: "https://platform.openai.com/api-keys",
  editableUrl: false,
  thinking: reasoningEffortThinking,
  // files in chat are taken by the same models that see photos
  guessModel: (id) => {
    const model = guessModel(id);
    return { ...model, pdf: model.vision };
  },
};
