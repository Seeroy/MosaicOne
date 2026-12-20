import type OpenAI from "openai";
import { APIError } from "openai";
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from "openai/resources/chat/completions";
import {
  type Connection,
  createClient,
  type GuardedFetch,
  type ModelCapabilities,
  type ProviderAdapter,
  connectionFetch,
} from "./adapter.ts";
import {
  type CapabilityOverrides,
  effectiveCapabilities,
  effectiveTraits,
  type ModelTraits,
  ProviderOptionsSchema,
} from "./model-traits.ts";
import { filterAudio, hearsAudio } from "./audio.ts";
import { AppError } from "@mosaic/core";
import type { ThinkingLevel } from "@mosaic/sdk";
import { AiErrors, toAiError } from "./errors.ts";
import { effectiveLimits, type ProviderLimiter, type ProviderLimits } from "./limiter.ts";
import type { ProviderRegistry } from "./registry.ts";
import { addressedTo, extrasState } from "./tool-extras.ts";
import { collectStream, type StreamedMessage, type StreamListener } from "./stream.ts";
import type { MeteredRole, UsageMeter } from "./usage.ts";
import type { Prices } from "./cost.ts";

export const AI_ROLES = ["chat", "fast", "search", "vision", "voice", "image", "tts"] as const;
export type AiRole = (typeof AI_ROLES)[number];

/** A role as stored: provider, model, what the model can do (ADR-0005) */
export interface RoleConfig {
  providerId: string;
  /** the provider kind: a core one or one a module contributed */
  kind: string;
  baseUrl: string;
  /** already decrypted, lives only for the duration of a run */
  apiKey: string;
  options: unknown;
  model: string;
  /** what the model was detected to do: provider data, or a guess by name for a model typed by hand */
  detected: ModelCapabilities & Partial<ModelTraits> & { prices?: Prices | undefined };
  /** the strings of the kind, such as a Yandex folder */
  params?: Readonly<Record<string, string>> | undefined;
  /** the address the owner let reach a local or private network, honoured only while it is the address in use */
  privateUrl?: string | null | undefined;
  /** the owner's own numbers for this connection; absent or null: those of the provider kind */
  limits?: Partial<ProviderLimits> | undefined;
  /** the owner's own switches, they win over detection (a model we failed to recognise still sees images) */
  overrides: CapabilityOverrides;
  /** null: the reasoning of the provider default */
  thinking: ThinkingLevel | null;
  /** typed by the owner, used when the adapter has no catalogue entry */
  prices: Prices;
  /** set for a connection that is not the caller's own: every request passes it, and it may refuse */
  gate?: CallGate | undefined;
}

/** wraps one request to a model, inside the limits of the provider */
export type CallGate = <T>(signal: AbortSignal | undefined, call: () => Promise<T>) => Promise<T>;

export interface RoleStore {
  getRole(role: AiRole): Promise<RoleConfig | null>;
  /** the spare models of the role, in the order they are asked; absent: the store keeps none */
  getFallbacks?(role: AiRole): Promise<RoleConfig[]>;
}

export interface RoleClient extends MeteredRole {
  /** the price of a second of recognition the owner typed, which beats what a kind computes itself */
  ownPerSecond?: { perSecond: number; currency: Prices["currency"] } | undefined;
  client: OpenAI;
  adapter: ProviderAdapter;
  connection: Connection;
  capabilities: ModelCapabilities;
  /** null: the provider default */
  thinking: ThinkingLevel | null;
  /** false: the model takes no tools, so none are offered */
  tools: boolean;
  /** the context window in tokens, null when unknown */
  contextTokens: number | null;
  /** runs a request inside the limits of the provider; every call to the model goes through it */
  slot<T>(signal: AbortSignal | undefined, call: () => Promise<T>): Promise<T>;
}

export interface AiRuntime {
  /** which provider kinds exist in this process: the core ones and those modules contributed */
  providers: ProviderRegistry;
  guardedFetch: GuardedFetch;
  timeoutMs: number;
  /** shared by every caller of a provider; without it requests are not held back */
  limiter?: ProviderLimiter | undefined;
}

/** The catalogue at the time of the answer, else what the owner typed, else what the model list publishes */
function pricing(adapter: ProviderAdapter, config: RoleConfig): (at: Date) => Prices {
  const { model, prices: typed, detected } = config;
  const owned = typed.inputPerM !== null || typed.outputPerM !== null || typed.perSecond != null;
  const stored = owned ? typed : (detected.prices ?? typed);
  return (at) => adapter.catalog?.pricesFor(model, at) ?? stored;
}

export function createRoleClient(config: RoleConfig, runtime: AiRuntime): RoleClient {
  const adapter = runtime.providers.adapterFor(config.kind);
  const connection: Connection = {
    baseUrl: config.baseUrl,
    apiKey: config.apiKey,
    options: ProviderOptionsSchema.parse(config.options),
    params: config.params,
    fetch: connectionFetch(adapter, config, runtime.guardedFetch),
    timeoutMs: runtime.timeoutMs,
  };
  const traits = effectiveTraits(config.detected, config.overrides);
  const limits = effectiveLimits(adapter.limits, config.limits);
  const limiter = runtime.limiter;
  const { gate } = config;
  const gated = <T>(signal: AbortSignal | undefined, call: () => Promise<T>): Promise<T> =>
    gate ? gate(signal, call) : call();
  return {
    tools: traits.tools,
    contextTokens: traits.contextTokens,
    slot: (signal, call) =>
      limiter
        ? limiter.run(config.providerId, limits, signal, () => gated(signal, call))
        : gated(signal, call),
    ...(gate && { shared: true }),
    client: createClient(adapter, connection),
    adapter,
    connection,
    providerId: config.providerId,
    model: config.model,
    capabilities: effectiveCapabilities(config.detected, config.overrides),
    thinking: config.thinking,
    billing: adapter.billing,
    costCurrency: adapter.costCurrency,
    pricesAt: pricing(adapter, config),
    ...(config.prices.perSecond != null && {
      ownPerSecond: { perSecond: config.prices.perSecond, currency: config.prices.currency },
    }),
  };
}

export async function resolveRole(
  store: RoleStore,
  role: AiRole,
  runtime: AiRuntime,
): Promise<RoleClient> {
  const config = await store.getRole(role);
  if (!config) throw new AppError(AiErrors.AI_NOT_CONFIGURED, { params: { role } });
  return createRoleClient(config, runtime);
}

/** Parameters only this provider understands: its flags and an explicitly chosen reasoning mode */
export function requestExtras(role: RoleClient): Record<string, unknown> {
  const { adapter, thinking } = role;
  return {
    ...adapter.requestExtras?.(role.connection.options),
    ...(adapter.thinking && thinking !== null ? adapter.thinking.extras(thinking) : {}),
  };
}

/** The provider wants the reasoning of earlier turns back when reasoning is on */
export const replaysReasoning = (role: RoleClient): boolean =>
  role.adapter.thinking?.replaysReasoning === true && role.thinking !== "off";

export interface ChatRequest {
  messages: ChatCompletionMessageParam[];
  tools?: ChatCompletionTool[];
  /** tools the history speaks of while none may be called, for an API that wants them declared all the same */
  closedTools?: ChatCompletionTool[];
  /** the caller sends a failed request again itself, so the SDK must not do it too */
  retriedByCaller?: boolean;
  /** records a call that failed after the provider had counted it; an answer is recorded by the caller */
  meter?: Pick<UsageMeter, "add">;
}

function withoutReasoning(message: ChatCompletionMessageParam): ChatCompletionMessageParam {
  if (!("reasoning_content" in message)) return message;
  const { reasoning_content: _dropped, ...rest } = message;
  return rest;
}

/** What the agent loop sees of a model; tests replace it with a script */
export interface ModelGateway {
  readonly role: RoleClient;
  complete(
    request: ChatRequest,
    signal: AbortSignal,
    listener?: StreamListener,
  ): Promise<StreamedMessage>;
}

// what a provider answers when it will not take a part of the request
const REFUSALS: ReadonlySet<number> = new Set([400, 404, 415, 422]);

export function createModelGateway(
  role: RoleClient,
  redact: (text: string) => string = (text) => text,
): ModelGateway {
  return {
    role,
    async complete(request, signal, listener) {
      // a spare of the chain may be deaf: it gets the words around the recording
      const audible = filterAudio(request.messages, (format) => hearsAudio(role, format));
      const ask = async (messages: ChatCompletionMessageParam[]): Promise<StreamedMessage> => {
        const { chat } = role.adapter;
        if (chat) return chat(role, { ...request, messages }, signal, listener ?? {});
        const params = {
          ...requestExtras(role),
          model: role.model,
          // a turn made by another model of the chain may carry reasoning or signatures this one does not accept
          messages: addressedTo(
            replaysReasoning(role) ? messages : messages.map(withoutReasoning),
            role,
            role.adapter.unsignedToolCall,
          ),
          ...(request.tools &&
            request.tools.length > 0 && { tools: request.tools, tool_choice: "auto" as const }),
          stream: true as const,
          stream_options: { include_usage: true },
        };
        const stream = await role.client.chat.completions.create(params, {
          signal,
          ...(request.retriedByCaller && { maxRetries: 0 }),
        });
        const { callExtras, ...answer } = await collectStream(stream, listener);
        const state = extrasState(role, callExtras);
        return { ...answer, ...(state && { state }) };
      };
      try {
        return await role.slot(signal, async () => {
          try {
            return await ask(audible.messages);
          } catch (error: unknown) {
            const refused = error instanceof APIError && REFUSALS.has(Number(error.status));
            if (!audible.heard || !refused || signal.aborted) throw error;
            return ask(filterAudio(audible.messages, () => false).messages);
          }
        });
      } catch (error: unknown) {
        // an owner's stop is not an error: the loop reads the signal, so the abort passes through untouched
        if (signal.aborted) throw error;
        throw toAiError(error, redact);
      }
    },
  };
}
