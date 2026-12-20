import { AppError } from "@mosaic/core";
import { AiErrors, toAiError } from "./errors.ts";
import {
  type AiRole,
  type AiRuntime,
  createModelGateway,
  createRoleClient,
  type ModelGateway,
  type RoleClient,
  type RoleConfig,
  type RoleStore,
} from "./gateway.ts";

/** The models of a role in the order they are asked: the assigned one, then the spares; never empty */
export type RoleChain = readonly [RoleClient, ...RoleClient[]];

export interface Failover {
  failed: RoleClient;
  next: RoleClient;
  error: AppError;
}

export type FailoverListener = (failover: Failover) => void | Promise<void>;

const sameModel = (a: RoleConfig, b: RoleConfig): boolean =>
  a.providerId === b.providerId && a.model === b.model;

/** A connection whose module is switched off is left out; if none can be built, the first reason is thrown */
export function buildChain(configs: readonly RoleConfig[], runtime: AiRuntime): RoleChain {
  const clients: RoleClient[] = [];
  let problem: unknown;
  const unique = configs.filter(
    (config, index) => configs.findIndex((other) => sameModel(config, other)) === index,
  );
  for (const config of unique) {
    try {
      clients.push(createRoleClient(config, runtime));
    } catch (error: unknown) {
      problem ??= error;
    }
  }
  const [first, ...rest] = clients;
  if (!first) throw problem;
  return [first, ...rest];
}

export async function chainConfigs(store: RoleStore, role: AiRole): Promise<RoleConfig[]> {
  const primary = await store.getRole(role);
  if (!primary) throw new AppError(AiErrors.AI_NOT_CONFIGURED, { params: { role } });
  return [primary, ...((await store.getFallbacks?.(role)) ?? [])];
}

export const resolveChain = async (
  store: RoleStore,
  role: AiRole,
  runtime: AiRuntime,
): Promise<RoleChain> => buildChain(await chainConfigs(store, role), runtime);

/** abort never falls through; when all fail the first error is thrown since it names the owner's choice */
export async function withFallback<T>(
  chain: RoleChain,
  signal: AbortSignal | undefined,
  call: (role: RoleClient) => Promise<T>,
  onFailover?: FailoverListener,
): Promise<{ value: T; role: RoleClient }> {
  let first: AppError | undefined;
  for (const [index, role] of chain.entries()) {
    try {
      return { value: await call(role), role };
    } catch (error: unknown) {
      if (signal?.aborted) throw error;
      const failure = toAiError(error);
      first ??= failure;
      const next = chain[index + 1];
      if (!next) break;
      await onFailover?.({ failed: role, next, error: failure });
    }
  }
  throw first;
}

/** sticks to the model that answered last, `role` follows it so usage is priced right */
export function createChainGateway(
  chain: RoleChain,
  redact: (text: string) => string = (text) => text,
  onFailover?: FailoverListener,
): ModelGateway {
  let remaining: RoleChain = chain;
  return {
    get role() {
      return remaining[0];
    },
    async complete(request, signal, listener) {
      const answer = await withFallback(
        remaining,
        signal,
        (role) => createModelGateway(role, redact).complete(request, signal, listener),
        onFailover,
      );
      const [first, ...rest] = remaining.slice(remaining.indexOf(answer.role));
      if (first) remaining = [first, ...rest];
      return answer.value;
    },
  };
}
