import { z } from "zod";
import { authHeaders, type CoreProvider, requestJson } from "../adapter.ts";
import { guessModel } from "../heuristics.ts";
import { modelsFromList } from "./model-list.ts";

// any model takes a PDF, OpenRouter parses it itself if needed
const CreditsSchema = z.object({
  data: z.object({ total_credits: z.number(), total_usage: z.number() }),
});

const definition: CoreProvider = {
  id: "openrouter",
  group: "abroad",
  label: "OpenRouter",
  baseUrl: "https://openrouter.ai/api/v1",
  keysUrl: "https://openrouter.ai/settings/keys",
  editableUrl: false,
  reportsCost: true,
  webSearch: "openrouter",
  // OpenRouter takes one `reasoning` object for every model behind it
  thinking: {
    levels: ["off", "low", "medium", "high"],
    extras: (level) => ({
      reasoning:
        level === "off" || level === "on" ? { enabled: level === "on" } : { effort: level },
    }),
  },
  guessModel: (id) => ({ ...guessModel(id), pdf: true }),
  async listModels(connection) {
    const body = await requestJson(
      connection,
      `${connection.baseUrl}/models`,
      authHeaders(definition, connection.apiKey),
    );
    return modelsFromList(body, (id) => ({ ...guessModel(id), pdf: true }));
  },
  async balance(connection) {
    const { data } = CreditsSchema.parse(
      await requestJson(
        connection,
        `${connection.baseUrl}/credits`,
        authHeaders(definition, connection.apiKey),
      ),
    );
    const left = data.total_credits - data.total_usage;
    return {
      available: left > 0,
      lines: [
        `$${left.toFixed(2)} left`,
        `$${data.total_usage.toFixed(2)} of $${data.total_credits.toFixed(2)} spent`,
      ],
    };
  },
  requestExtras: () => ({ usage: { include: true } }),
};

export const openRouter: CoreProvider = {
  ...definition,
  // Telegram voice messages are ogg, so a model behind OpenRouter can hear them as they are
  audioFormats: ["wav", "mp3", "ogg", "flac", "m4a", "aac", "aiff"],
};
