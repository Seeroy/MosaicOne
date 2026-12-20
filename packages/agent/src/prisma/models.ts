import {
  type AiRole,
  type AiRuntime,
  buildChain,
  createChainGateway,
  type Failover,
  type ModelGateway,
  type RoleChain,
  type RoleClient,
  type RoleStore,
  chainConfigs,
  withFallback,
} from "@mosaic/ai";
import type { Database } from "@mosaic/core";
import { replaceGoneModel } from "./ai-state.ts";

export interface ModelDeps {
  prisma: Database;
  roles: RoleStore;
  runtime: AiRuntime;
}

/** the role moves only after a spare answered, if all models fail it may just be the network */
/** models that answered "not found" during a call, replaced by the one that answered after it */
export interface GoneModels {
  note(failover: Failover): void;
  settle(answered: RoleClient): Promise<void>;
}

export function trackGoneModels(prisma: Database, role: AiRole): GoneModels {
  const gone: RoleClient[] = [];
  return {
    note(failover: Failover): void {
      if (failover.error.code === "AI_MODEL_NOT_FOUND") gone.push(failover.failed);
    },
    async settle(answered: RoleClient): Promise<void> {
      for (const model of gone.splice(0)) {
        if (model !== answered) await replaceGoneModel(prisma, role, model, answered);
      }
    },
  };
}

/** One call to a role with its spare models behind it, such as a description of an image */
export async function askRole<T>(
  deps: ModelDeps,
  role: AiRole,
  signal: AbortSignal,
  call: (client: RoleClient) => Promise<T>,
): Promise<{ value: T; role: RoleClient }> {
  const chain = buildChain(await chainConfigs(deps.roles, role), deps.runtime);
  const gone = trackGoneModels(deps.prisma, role);
  const answer = await withFallback(chain, signal, call, (failover) => gone.note(failover));
  await gone.settle(answer.role);
  return answer;
}

/** A gateway of a role for a side job such as a title; null when the role is not set up */
export async function optionalGateway(
  deps: ModelDeps,
  role: AiRole,
): Promise<{ gateway: ModelGateway; chain: RoleChain } | null> {
  if ((await deps.roles.getRole(role)) === null) return null;
  const chain = buildChain(await chainConfigs(deps.roles, role), deps.runtime);
  return { gateway: createChainGateway(chain), chain };
}
