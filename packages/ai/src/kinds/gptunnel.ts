import { z } from "zod";
import {
  authHeaders,
  type CoreProvider,
  reasoningEffortThinking,
  requestJson,
} from "../adapter.ts";
import { guessModel } from "../heuristics.ts";
import { rub } from "./listing.ts";

// key goes without Bearer; useWalletBalance charges the personal wallet instead of the business one
const ModelsSchema = z.object({
  data: z.array(z.object({ id: z.string(), deprecated: z.boolean().catch(false) })),
});
const BalanceSchema = z.object({ balance: z.number(), creditLimit: z.number().catch(0) });
const CostSchema = z.object({ total_cost: z.number().nonnegative() });

// /models lists only LLMs, the transcription model is added here
const WHISPER = { ...guessModel("whisper-1"), stt: true };

export const gptTunnel: CoreProvider = {
  id: "gptunnel",
  label: "GPTunnel",
  group: "russia",
  baseUrl: "https://gptunnel.ru/v1",
  keysUrl: "https://gptunnel.ru/profile",
  editableUrl: false,
  options: [
    {
      key: "useWalletBalance",
      label: "Personal wallet",
      hint: "charge the personal balance instead of the business account",
    },
  ],
  authHeaders: (apiKey) => ({ Authorization: apiKey }),
  reportsCost: true,
  costCurrency: "RUB",
  billing: {
    unit: "RUB",
    label: "RUB",
    read: (usage) => {
      const parsed = CostSchema.safeParse(usage);
      return parsed.success ? parsed.data.total_cost : null;
    },
  },
  thinking: reasoningEffortThinking,
  requestExtras: (options) => (options["useWalletBalance"] ? { useWalletBalance: true } : {}),
  async listModels(connection) {
    const { data } = ModelsSchema.parse(
      await requestJson(
        connection,
        `${connection.baseUrl}/models`,
        authHeaders(gptTunnel, connection.apiKey),
      ),
    );
    const models = data
      .filter((model) => !model.deprecated)
      .map((model) => guessModel(model.id))
      .toSorted((a, b) => a.id.localeCompare(b.id));
    return [...models, WHISPER];
  },
  async balance(connection) {
    const url = new URL(`${connection.baseUrl}/balance`);
    if (connection.options["useWalletBalance"]) url.searchParams.set("useWalletBalance", "true");
    const { balance, creditLimit } = BalanceSchema.parse(
      await requestJson(connection, url, authHeaders(gptTunnel, connection.apiKey)),
    );
    return {
      available: balance + creditLimit > 0,
      lines: [
        `${rub(balance)}${connection.options["useWalletBalance"] ? " on the personal wallet" : ""}`,
        ...(creditLimit > 0 ? [`credit limit ${rub(creditLimit)}`] : []),
      ],
    };
  },
};
