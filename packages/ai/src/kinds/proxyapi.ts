import { z } from "zod";
import { authHeaders, type CoreProvider, requestJson } from "../adapter.ts";
import { rub } from "./listing.ts";

// ids only in the list, capabilities guessed by name: https://proxyapi.ru/docs/api-overview, read on 2026-12-04

const BalanceSchema = z.object({
  /** of a key with a budget: what is left of that budget, not of the account */
  balance: z.number(),
  budget: z.object({ limit: z.number(), used: z.number() }).optional(),
});

export const proxyApi: CoreProvider = {
  id: "proxyapi",
  label: "ProxyAPI",
  group: "russia",
  baseUrl: "https://api.proxyapi.ru/v1",
  keysUrl: "https://console.proxyapi.ru/keys",
  editableUrl: false,
  reportsCost: true,
  costCurrency: "RUB",
  costHeader: "x-cost-rub",
  // only the Responses endpoint searches, for three vendors: https://proxyapi.ru/docs/web-search, read on 2026-12-04
  webSearch: "responses",
  searches: (model) => /^(openai|anthropic|google)\//.test(model),
  // a key may ask for the balance only once the owner allows it in the cabinet of the provider
  async balance(connection) {
    const { balance, budget } = BalanceSchema.parse(
      await requestJson(
        connection,
        new URL("/proxyapi/balance", connection.baseUrl),
        authHeaders(proxyApi, connection.apiKey),
      ),
    );
    return {
      available: balance > 0,
      lines: budget
        ? [`${rub(balance)} left of the budget of this key, ${rub(budget.limit)}`]
        : [rub(balance)],
    };
  },
};
