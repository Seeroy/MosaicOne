import {
  type AiRuntime,
  authHeaders,
  buildChain,
  chainConfigs,
  requestExtras,
  type RoleChain,
  type RoleClient,
  type RoleConfig,
  type UsageMeter,
} from "@mosaic/ai";
import type { ThinkingLevel } from "@mosaic/sdk";
import { createProviderSearch, type ProviderSearch } from "@mosaic/web-layer";
import type { ModelChoice } from "../model-choice.ts";
import type { PrismaRoleStore } from "./ai-stores.ts";

interface RunChoices {
  /** another model for this answer alone, else the chat's own, else none */
  model: ModelChoice | null;
  thinking: ThinkingLevel | null;
}

/** the chosen model goes in front of the chat role chain, a gone connection falls back to the role */
export async function chatChain(
  roles: PrismaRoleStore,
  runtime: AiRuntime,
  choices: RunChoices,
): Promise<RoleChain> {
  const chosen = choices.model ? await roles.configFor("chat", choices.model) : null;
  let configs: RoleConfig[];
  if (chosen === null) configs = await chainConfigs(roles, "chat");
  else {
    const spares = (await roles.getRole("chat")) ? await chainConfigs(roles, "chat") : [];
    configs = [chosen, ...spares];
  }
  const [first, ...rest] = configs;
  if (first && choices.thinking !== null)
    configs = [{ ...first, thinking: choices.thinking }, ...rest];
  return buildChain(configs, runtime);
}

/** billed to the run, undefined when no connected provider can search */
export function providerSearchOf(
  models: readonly RoleClient[],
  meter: UsageMeter,
): ProviderSearch | undefined {
  for (const role of models) {
    // a provider search is asked of an OpenAI-compatible API, which a kind with its own API does not have
    if (role.adapter.chat || role.adapter.searches?.(role.model) === false) continue;
    const style = role.adapter.webSearch ?? (role.capabilities.search ? "options" : undefined);
    if (!style) continue;
    return createProviderSearch(
      {
        style,
        baseUrl: role.connection.baseUrl,
        headers: authHeaders(role.adapter, role.connection.apiKey, role.connection.params),
        model: role.model,
        extras: requestExtras(role),
        // a search on a key of somebody else stands under the same cap as an answer
        fetch: role.shared
          ? (input, init) =>
              role.slot(init?.signal ?? undefined, () => role.connection.fetch(input, init))
          : role.connection.fetch,
      },
      async (bill) => {
        if (bill.kind === "flat") await meter.addFlat(role, bill.model, bill.usd);
        else await meter.add({ ...role, model: `${role.model}:web-search` }, bill.usage);
      },
    );
  }
  return undefined;
}
