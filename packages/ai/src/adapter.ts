import type {
  ModelCapabilities,
  ProviderBalance,
  ProviderConnection,
  ProviderDefinition,
  ProviderFetch,
  ProviderOptionSpec,
} from "@mosaic/sdk";
import OpenAI, { APIError } from "openai";
import type { CompletionUsage } from "openai/resources/completions";
import type { AudioFormat } from "./audio.ts";
import type { AiRole } from "./gateway.ts";
import { createPrivateFetch } from "./endpoint-guard.ts";
import { guessModel } from "./heuristics.ts";
import type { ChatTransport } from "./transport.ts";
import type { Prices } from "./cost.ts";
import type { ModelOption, ProviderOptions } from "./model-traits.ts";

// only adapter fields and model capabilities may depend on the provider kind

export type { ModelCapabilities, ProviderOptionSpec };

/** `params`: the strings a kind asks for besides the key, such as a Yandex folder */
export type Connection = ProviderConnection & {
  params?: Readonly<Record<string, string>> | undefined;
};
export type GuardedFetch = ProviderFetch;
export type BalanceInfo = ProviderBalance;

/** As in a definition, except that reading the charge may take a call to the host of an isolated module */
export type Billing = Omit<NonNullable<ProviderDefinition["billing"]>, "read"> & {
  read(usage: object): number | null | Promise<number | null>;
};

export type Thinking = NonNullable<ProviderDefinition["thinking"]>;

interface SpeechRequest {
  text: string;
  /** as the provider names its voices */
  voice: string;
  speed: number;
  model: string;
  signal?: AbortSignal | undefined;
}

interface Speaking {
  audio: Uint8Array;
  /** the tokens of the call, where the provider counts them */
  usage?: CompletionUsage | undefined;
}

/** Synthesis of a provider whose way is not the usual `/audio/speech`; answers Ogg Opus, MP3 or WAV */
type Speech = (connection: Connection, request: SpeechRequest) => Promise<Speaking>;

interface TranscriptionRequest {
  audio: Uint8Array;
  /** the language of the owner, for a provider that has to be told */
  language: "ru" | "en";
  model: string;
  signal?: AbortSignal | undefined;
}

interface Transcript {
  text: string;
  /** what the call cost by the price list of the provider, null when it cannot be told */
  costRub: number | null;
  /** the seconds the provider charges for, where it charges by length */
  billedSeconds?: number | undefined;
  usage?: CompletionUsage | undefined;
}

/** Recognition of a provider that has no OpenAI-compatible `/audio/transcriptions` */
type Transcription = (connection: Connection, request: TranscriptionRequest) => Promise<Transcript>;

/** How the web search of a provider is asked; the last two are of kinds of the core alone */
type SearchStyle = NonNullable<ProviderDefinition["webSearch"]> | "aitunnel" | "responses";

/** Where a kind stands in the picker of the connect dialog; `other`: contributed by a module */
export type ProviderGroup = "russia" | "abroad" | "local" | "custom" | "other";

/** A string a connection of the kind needs besides the key */
export interface ProviderParam {
  key: string;
  label: string;
  hint: string;
  pattern: RegExp;
}

export type SpeechFormat = "opus" | "mp3";

export const IMAGE_SIZES = ["1024x1024", "1536x1024", "1024x1536"] as const;
export type ImageSize = (typeof IMAGE_SIZES)[number];

export interface ImageBody {
  prompt: string;
  n?: number;
  size?: ImageSize;
  response_format?: "b64_json";
}

/** What a kind the core ships may say about itself and the module contract does not offer yet */
interface CoreTraits {
  group?: ProviderGroup;
  /** a core price list may also say what cache writes and long prompts cost */
  catalog?: { pricesFor(model: string, at: Date): Prices | undefined };
  /** the way to the model when it is not OpenAI chat completions */
  chat?: ChatTransport;
  /** roles this kind has no endpoint for, so it is not offered for them */
  unservedRoles?: readonly AiRole[];
  speech?: Speech;
  transcribe?: Transcription;
  webSearch?: SearchStyle;
  /** whether the web search of the kind works with this model; absent: with any */
  searches?(model: string): boolean;
  /** what `input_audio` takes here, when it is more or less than wav and mp3 */
  audioFormats?: readonly AudioFormat[];
  /** accepted formats of /audio/transcriptions when the hub must reject others itself, empty: no such method */
  sttFormats?: readonly AudioFormat[];
  /** what `/audio/speech` is asked for, null: the provider cannot speak; absent: Ogg Opus */
  speechFormat?(model: string): SpeechFormat | null;
  /** a response header that names the cost in roubles of an answer that is not JSON */
  costHeader?: string;
  /** the body of `/images/generations` besides the model, when the usual one is refused */
  imageRequest?(request: { prompt: string; size: ImageSize }): ImageBody;
  /** `extra_content` this provider accepts on a tool call it did not make itself */
  unsignedToolCall?: Record<string, unknown>;
  params?: readonly ProviderParam[];
  /** the provider can be connected without a key */
  keyOptional?: boolean;
  /** the owner may let a connection of this kind reach a local or private address */
  privateAddress?: boolean;
}

export type CoreProvider = Omit<
  ProviderDefinition,
  "catalog" | "authHeaders" | "listModels" | "balance" | "webSearch"
> &
  CoreTraits & {
    authHeaders?(apiKey: string, params?: Readonly<Record<string, string>>): Record<string, string>;
    listModels?(connection: Connection): Promise<ModelOption[]>;
    balance?(connection: Connection): Promise<BalanceInfo>;
  };

export interface ProviderAdapter extends CoreTraits {
  group: ProviderGroup;
  id: string;
  label: string;
  baseUrl: string | null;
  keysUrl?: string | undefined;
  editableUrl: boolean;
  options?: ProviderOptionSpec[] | undefined;
  authHeaders?: CoreProvider["authHeaders"] | undefined;
  listModels(connection: Connection): Promise<ModelOption[]>;
  guessModel(id: string): ModelOption | Promise<ModelOption>;
  /** wraps the fetch of a connection of this kind; absent for the providers the core and its modules are trusted with */
  guard?: ((fetch: GuardedFetch, baseUrl: string) => GuardedFetch) | undefined;
  balance?: ((connection: Connection) => Promise<BalanceInfo>) | undefined;
  reportsCost: boolean;
  costCurrency?: ProviderDefinition["costCurrency"];
  limits?: ProviderDefinition["limits"];
  billing?: Billing | undefined;
  thinking?: Thinking | undefined;
  requestExtras?: ((options: ProviderOptions) => Record<string, unknown>) | undefined;
}

export const authHeaders = (
  adapter: Pick<ProviderAdapter, "authHeaders">,
  apiKey: string,
  params?: Readonly<Record<string, string>>,
): Record<string, string> =>
  adapter.authHeaders?.(apiKey, params) ?? { Authorization: `Bearer ${apiKey}` };

/** The SDK adds Bearer itself, adapter headers override it */
export const createClient = (adapter: ProviderAdapter, connection: Connection): OpenAI =>
  new OpenAI({
    // the SDK will not start without one, and a keyless server ignores it
    apiKey: connection.apiKey || "none",
    baseURL: connection.baseUrl,
    timeout: connection.timeoutMs,
    maxRetries: 1,
    fetch: connection.fetch,
    ...(adapter.authHeaders && {
      defaultHeaders: adapter.authHeaders(connection.apiKey, connection.params),
    }),
  });

async function listModelIds(client: OpenAI): Promise<string[]> {
  const models: string[] = [];
  for await (const model of client.models.list()) {
    models.push(model.id);
    if (models.length >= 1000) break;
  }
  return models.toSorted((a, b) => a.localeCompare(b));
}

const httpError = ({ status, headers }: Response): Error =>
  APIError.generate(status, { message: "request failed" }, "request failed", headers);

export async function requestJson(
  connection: Pick<Connection, "fetch">,
  url: string | URL,
  headers: Record<string, string>,
  init: { body?: object; timeoutMs?: number } = {},
): Promise<unknown> {
  const response = await connection.fetch(url, {
    method: init.body ? "POST" : "GET",
    headers: {
      ...headers,
      Accept: "application/json",
      ...(init.body && { "Content-Type": "application/json" }),
    },
    ...(init.body && { body: JSON.stringify(init.body) }),
    signal: AbortSignal.timeout(init.timeoutMs ?? 15_000),
  });
  // the error of the SDK, so that a refused key reads the same as in a model request
  if (!response.ok) throw httpError(response);
  return response.json();
}

/** reasoning_effort "none" turns reasoning off; `on` sends nothing, so the model default applies */
export const reasoningEffortThinking: Thinking = {
  levels: ["off", "low", "medium", "high"],
  extras: (level) => (level === "on" ? {} : { reasoning_effort: level === "off" ? "none" : level }),
};

/** an isolated module answers some hooks later (ADR-0039) */
export interface ProviderHooks {
  guard(fetch: GuardedFetch, baseUrl: string): GuardedFetch;
  guessModel?: ((id: string) => Promise<ModelOption | null>) | undefined;
  billed?: ((usage: object) => Promise<number | null>) | undefined;
}

/** The only fetch a connection of this kind may use: the key travels on it */
export function connectionFetch(
  adapter: Pick<ProviderAdapter, "guard" | "privateAddress">,
  connection: { baseUrl: string; privateUrl?: string | null | undefined },
  fetch: GuardedFetch,
): GuardedFetch {
  const { baseUrl, privateUrl } = connection;
  if (adapter.guard) return adapter.guard(fetch, baseUrl);
  // the permission names an address, so it ends by itself when the connection moves
  const permitted = adapter.privateAddress === true && privateUrl === baseUrl;
  return permitted ? createPrivateFetch(baseUrl, fetch) : fetch;
}

/** A definition with its defaults filled in: models through the OpenAI client, capabilities guessed by name */
export function adapterFromDefinition(
  definition: CoreProvider,
  hooks?: ProviderHooks,
): ProviderAdapter {
  const remoteGuess = hooks?.guessModel;
  const billed = hooks?.billed;
  const adapter: ProviderAdapter = {
    ...definition,
    group: definition.group ?? "other",
    reportsCost: definition.reportsCost ?? false,
    guessModel: remoteGuess
      ? async (id) => (await remoteGuess(id)) ?? guessModel(id)
      : (definition.guessModel ?? guessModel),
    ...(hooks && { guard: hooks.guard }),
    ...(billed && definition.billing && { billing: { ...definition.billing, read: billed } }),
    async listModels(connection) {
      if (definition.listModels) return definition.listModels(connection);
      const ids = await listModelIds(createClient(adapter, connection));
      return Promise.all(ids.map((id) => adapter.guessModel(id)));
    },
  };
  return adapter;
}
