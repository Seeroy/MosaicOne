import { z } from "zod";
import { authHeaders, requestJson, type CoreProvider } from "../adapter.ts";
import { deepSeekPrices, findDeepSeekModel } from "../catalog/deepseek.ts";
import { guessModel, isChatModel } from "../heuristics.ts";

// its Search API is a fallback of the web layer (ADR-0014)
const BalanceSchema = z.object({
  is_available: z.boolean(),
  balance_infos: z.array(
    z.object({
      currency: z.string(),
      total_balance: z.string(),
      granted_balance: z.string().optional(),
    }),
  ),
});

export const deepSeek: CoreProvider = {
  id: "deepseek",
  group: "abroad",
  label: "DeepSeek",
  baseUrl: "https://api.deepseek.com",
  keysUrl: "https://platform.deepseek.com/api_keys",
  editableUrl: false,
  webSearch: "deepseek",
  guessModel: (id) => ({
    ...guessModel(id),
    vision: findDeepSeekModel(id)?.vision ?? false,
    search: isChatModel(id),
  }),
  catalog: {
    pricesFor: (id, at) => {
      const model = findDeepSeekModel(id);
      return model ? deepSeekPrices(model, at) : undefined;
    },
  },
  thinking: {
    levels: ["off", "on"],
    extras: (level) => ({ thinking: { type: level === "off" ? "disabled" : "enabled" } }),
    replaysReasoning: true,
  },
  async balance(connection) {
    const data = BalanceSchema.parse(
      await requestJson(
        connection,
        `${new URL(connection.baseUrl).origin}/user/balance`,
        authHeaders(deepSeek, connection.apiKey),
      ),
    );
    return {
      available: data.is_available,
      lines: data.balance_infos.map((info) => {
        const bonus =
          info.granted_balance && Number(info.granted_balance) > 0
            ? ` (bonus ${info.granted_balance})`
            : "";
        return `${info.total_balance} ${info.currency}${bonus}`;
      }),
    };
  },
};
