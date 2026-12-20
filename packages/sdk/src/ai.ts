/** a module defines a provider, the core turns it into a working adapter (ADR-0022) */

/** What a model can do; stored on the role assignment, the owner can switch each flag by hand */
/** a switch or an effort, `on` is the model's own default */
export const THINKING_LEVELS = ["off", "on", "low", "medium", "high"] as const;
export type ThinkingLevel = (typeof THINKING_LEVELS)[number];

export interface ModelCapabilities {
  vision: boolean;
  search: boolean;
  pdf: boolean;
  /** takes audio as an input_audio part in chat */
  audio: boolean;
}

export interface ProviderModel extends ModelCapabilities {
  id: string;
  /** null when the provider does not say; the model stays in the list */
  tools: boolean | null;
  /** a model for /audio/transcriptions (whisper) */
  stt: boolean;
  /** the model can reason before it answers; absent or null when the provider does not say */
  reasoning?: boolean | null;
  /** the context window in tokens; absent or null when the provider does not say */
  contextTokens?: number | null;
}

/** Flags the owner can set on a connected provider, e.g. "charge the personal wallet" */
export interface ProviderOptionSpec {
  key: string;
  label: string;
  hint: string;
}

export type ProviderFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

/** What a provider hook gets; `fetch` is the guarded one, the only way out to the network */
export interface ProviderConnection {
  baseUrl: string;
  apiKey: string;
  options: Record<string, boolean>;
  fetch: ProviderFetch;
  timeoutMs: number;
}

export interface ProviderBalance {
  lines: string[];
  available: boolean;
}

export type Currency = "USD" | "RUB";

/** USD per million tokens, null for an unknown price */
export interface ProviderPrices {
  inputPerM: number | null;
  cachedPerM: number | null;
  outputPerM: number | null;
  /** for peak-hour tariffs: did the request fall into the peak */
  peak?: boolean;
}

export interface ProviderDefinition {
  /** the provider kind stored with a connection; must start with the module slug, e.g. `acme` */
  id: string;
  label: string;
  /** null: the owner types the address */
  baseUrl: string | null;
  keysUrl?: string;
  editableUrl: boolean;
  options?: ProviderOptionSpec[];
  /** Bearer by default */
  authHeaders?(apiKey: string): Record<string, string>;
  /** default: GET {baseUrl}/models, OpenAI format, capabilities guessed by name */
  listModels?(connection: ProviderConnection): Promise<ProviderModel[]>;
  /** capabilities of a model typed by hand */
  guessModel?(id: string): ProviderModel;
  balance?(connection: ProviderConnection): Promise<ProviderBalance>;
  /** models with prices that depend on time; undefined when the model is not in the catalogue */
  catalog?: { pricesFor(model: string, at: Date): ProviderPrices | undefined };
  /** what one connection may ask at once; the owner can set other numbers on the connection */
  limits?: { requestsPerMinute?: number; concurrency?: number };
  /** `search_options` is also assumed for a model marked as able to search */
  webSearch?: "openrouter" | "deepseek" | "options";
  /** the provider reports the price of a request itself, so no prices need to be typed */
  reportsCost?: boolean;
  /** the currency of a bare `usage.cost`; `cost_usd` and `cost_rub` say theirs by name. Absent: US dollars */
  costCurrency?: Currency;
  /** what the provider bills in its own unit (credits, roubles); `read` takes the `usage` of a response */
  billing?: { unit: string; label: string; read(usage: object): number | null };
  thinking?: {
    /** what the owner may pick besides the provider default: `["off", "on"]` for a switch, efforts for the rest */
    levels: readonly ThinkingLevel[];
    /** request parameters for a level the owner picked; a level the provider lacks maps to the nearest one */
    extras(level: ThinkingLevel): Record<string, unknown>;
    /** with tools the provider wants the reasoning of earlier turns back */
    replaysReasoning?: boolean;
  };
  /** parameters of every chat request */
  requestExtras?(options: Record<string, boolean>): Record<string, unknown>;
}

export const defineProvider = (definition: ProviderDefinition): ProviderDefinition => {
  if (!/^[a-z][a-z0-9-]*(\.[a-z0-9-]+)*$/.test(definition.id)) {
    throw new Error(`Provider id ${definition.id} must be lowercase letters, digits and dashes`);
  }
  if (definition.baseUrl === null && !definition.editableUrl) {
    throw new Error(`Provider ${definition.id} has no address and the owner cannot type one`);
  }
  return definition;
};
