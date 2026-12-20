/** What the answer of a run cost, summed over every model call recorded for it */
export interface RunSpend {
  /** the model that answered first, then the others the run called */
  models: readonly string[];
  /** the model the spare one answered instead of, null when the chosen one answered */
  fallbackFrom: string | null;
  inputTokens: number;
  /** part of the input read from the cache of the provider */
  cachedTokens: number;
  outputTokens: number;
  /** part of the output spent on reasoning */
  reasoningTokens: number;
  /** null when a call has no known price or rate, never zero */
  costRub: number | null;
  costUsd: number | null;
  /** what providers took in their own units */
  billed: Readonly<Record<string, number>>;
  /** a provider that bills in its own unit did not say how much */
  billedMissing: boolean;
  tariff: "peak" | "off-peak" | "mixed" | null;
}

export interface UsagePort {
  /** null while the owner keeps the line off, or when no model was called */
  spendOfRun(telegramId: bigint, runId: string): Promise<RunSpend | null>;
  /** whether the owner wants the line under answers */
  usageShown(telegramId: bigint): Promise<boolean>;
  setUsageShown(telegramId: bigint, on: boolean): Promise<void>;
}
