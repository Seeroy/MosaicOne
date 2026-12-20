import type { Currency } from "@mosaic/sdk";
import type { CompletionUsage } from "openai/resources/completions";
import { z } from "zod";
import {
  type BillingUnit,
  cachedTokensOf,
  type Charge,
  costOf,
  extendUsage,
  type Prices,
  reportedCost,
  type Tariff,
} from "./cost.ts";

/** One model call as it is stored in `ai_usage` */
export interface UsageRecord {
  providerId: string;
  model: string;
  promptTokens: number;
  cachedTokens: number;
  completionTokens: number;
  reasoningTokens: number;
  /** null: no source knew the price */
  costUsd: number | null;
  /** in the provider's own unit, null when it did not report */
  billed: number | null;
  billedUnit: BillingUnit | null;
  /** converted at the rate of this request; null when no rate is known */
  costRub: number | null;
}

export interface UsageSink {
  record(entry: UsageRecord): Promise<void>;
}

export interface ExchangeRates {
  /** roubles per dollar now, null when unknown */
  rubPerUsd(): number | null;
}

export interface UsageTotals {
  promptTokens: number;
  cachedTokens: number;
  completionTokens: number;
  /** part of completionTokens spent on reasoning, billed as output */
  reasoningTokens: number;
  /** null when at least one call has an unknown price */
  costUsd: number | null;
  /** the same in roubles at the rate of each request; null when any call has no rate or no price */
  costRub: number | null;
  tariff: Tariff | null;
  /** billed by providers in their own units for this answer */
  billed: Record<BillingUnit, number>;
  /** the provider bills in its unit but did not send it in usage */
  billedMissing: boolean;
}

const nullableCost = z.number().nullable().catch(null);

/** the totals as `agent_run.usage` keeps them; older rows lack the later fields */
export const UsageTotalsSchema: z.ZodType<UsageTotals> = z.object({
  promptTokens: z.number(),
  cachedTokens: z.number().catch(0),
  completionTokens: z.number(),
  reasoningTokens: z.number().catch(0),
  costUsd: nullableCost,
  costRub: nullableCost,
  tariff: z.enum(["peak", "off-peak", "mixed"]).nullable().catch(null),
  billed: z.record(z.string(), z.number()).catch({}),
  billedMissing: z.boolean().catch(false),
});

const sumKnown = (left: number | null, right: number | null): number | null =>
  left === null || right === null ? null : left + right;

/** What two sets of calls used together; an unknown cost on either side keeps the sum unknown */
export function addUsageTotals(left: UsageTotals, right: UsageTotals): UsageTotals {
  const billed = { ...left.billed };
  for (const [unit, amount] of Object.entries(right.billed))
    billed[unit] = (billed[unit] ?? 0) + amount;
  const tariffs = new Set([left.tariff, right.tariff].filter((tariff) => tariff !== null));
  return {
    promptTokens: left.promptTokens + right.promptTokens,
    cachedTokens: left.cachedTokens + right.cachedTokens,
    completionTokens: left.completionTokens + right.completionTokens,
    reasoningTokens: left.reasoningTokens + right.reasoningTokens,
    costUsd: sumKnown(left.costUsd, right.costUsd),
    costRub: sumKnown(left.costRub, right.costRub),
    tariff: tariffs.size > 1 ? "mixed" : ([...tariffs][0] ?? null),
    billed,
    billedMissing: left.billedMissing || right.billedMissing,
  };
}

interface MeterState {
  totals: UsageTotals;
  calls: number;
}

const emptyState = (): MeterState => ({
  totals: {
    promptTokens: 0,
    cachedTokens: 0,
    completionTokens: 0,
    reasoningTokens: 0,
    costUsd: 0,
    costRub: 0,
    tariff: null,
    billed: {},
    billedMissing: false,
  },
  calls: 0,
});

export interface MeteredRole {
  providerId: string;
  model: string;
  billing:
    | { unit: BillingUnit; read(usage: object): number | null | Promise<number | null> }
    | undefined;
  /** the currency of a bare `usage.cost`, a property of the provider kind; absent: US dollars */
  costCurrency?: Currency | undefined;
  pricesAt(at: Date): Prices;
  /** the connection belongs to somebody else, who pays for it */
  shared?: boolean | undefined;
}

/** The row of a call that counted no tokens and has no known price */
const blankRecord = (role: MeteredRole): UsageRecord => ({
  providerId: role.providerId,
  model: role.model,
  promptTokens: 0,
  cachedTokens: 0,
  completionTokens: 0,
  reasoningTokens: 0,
  costUsd: null,
  billed: null,
  billedUnit: null,
  costRub: null,
});

/** Accumulates the usage of every call made for one answer to the owner */
export class UsageMeter {
  private readonly state: MeterState;

  constructor(
    private readonly sink: UsageSink,
    private readonly rates: ExchangeRates,
    state: MeterState = emptyState(),
  ) {
    this.state = state;
  }

  get totals(): UsageTotals {
    return this.state.totals;
  }

  /** writes rows under another role but adds into the same totals */
  forSink(sink: UsageSink): UsageMeter {
    return new UsageMeter(sink, this.rates, this.state);
  }

  async add(role: MeteredRole, usage: CompletionUsage | undefined): Promise<void> {
    if (!usage) {
      // the provider sent no usage, so the cost of the answer can no longer be known
      this.totals.costUsd = null;
      this.totals.costRub = null;
      // a call on the keys of somebody else is written down even so, to be counted against its limit
      if (role.shared) await this.sink.record(blankRecord(role));
      return;
    }
    const extended = extendUsage(usage);
    // the price is taken at the time of the answer: catalogue tariffs depend on the hour
    const prices = role.pricesAt(new Date());
    const cached = cachedTokensOf(extended);
    const reasoning = usage.completion_tokens_details?.reasoning_tokens ?? 0;
    const billing = role.billing;
    const billed = (await billing?.read(usage)) ?? null;
    // a provider that bills in roubles has named the price itself, whatever the lists say
    const { usd, rub } = this.convert(
      billing?.unit === "RUB" && billed !== null
        ? { usd: reportedCost(usage, role.costCurrency)?.usd ?? null, rub: billed }
        : costOf(usage, prices, role.costCurrency),
    );
    this.state.calls += 1;
    this.totals.promptTokens += usage.prompt_tokens;
    this.totals.cachedTokens += cached;
    this.totals.completionTokens += usage.completion_tokens;
    this.totals.reasoningTokens += reasoning;
    if (billing && billed === null) this.totals.billedMissing = true;
    if (billing && billed !== null) {
      this.totals.billed[billing.unit] = (this.totals.billed[billing.unit] ?? 0) + billed;
    }
    if (prices.peak !== undefined) {
      const tariff: Tariff = prices.peak ? "peak" : "off-peak";
      this.totals.tariff = this.totals.tariff && this.totals.tariff !== tariff ? "mixed" : tariff;
    }
    this.addTotals(usd, rub);
    await this.sink.record({
      providerId: role.providerId,
      model: role.model,
      promptTokens: usage.prompt_tokens,
      cachedTokens: cached,
      completionTokens: usage.completion_tokens,
      reasoningTokens: reasoning,
      costUsd: usd,
      billed,
      billedUnit: billed === null ? null : (billing?.unit ?? null),
      costRub: rub,
    });
  }

  /** for calls without usage such as images; `estimate` keeps token limits honest */
  async recordUnknown(
    role: MeteredRole,
    estimate: { promptTokens: number; completionTokens: number } = {
      promptTokens: 0,
      completionTokens: 0,
    },
  ): Promise<void> {
    this.state.calls += 1;
    this.totals.costUsd = null;
    this.totals.costRub = null;
    await this.sink.record({ ...blankRecord(role), ...estimate });
  }

  /** A call billed per request rather than per token, such as a provider's search */
  async addFlat(role: MeteredRole, model: string, costUsd: number): Promise<void> {
    this.state.calls += 1;
    const { rub } = this.convert({ usd: costUsd, rub: null });
    this.addTotals(costUsd, rub);
    await this.sink.record({ ...blankRecord(role), model, costUsd, costRub: rub });
  }

  /** A call the hub prices in roubles from a published price list, such as recognition by the second */
  async addPriced(role: MeteredRole, costRub: number): Promise<void> {
    this.state.calls += 1;
    const { usd } = this.convert({ usd: null, rub: costRub });
    this.addTotals(usd, costRub);
    await this.sink.record({ ...blankRecord(role), costUsd: usd, costRub });
  }

  /** Fills in the missing currency at the rate of the request; without a rate it stays unknown */
  private convert(charge: Charge | null): Charge {
    if (!charge) return { usd: null, rub: null };
    const rate = this.rates.rubPerUsd();
    const { usd, rub } = charge;
    return {
      usd: usd ?? (rub === null || rate === null ? null : rub / rate),
      rub: rub ?? (usd === null || rate === null ? null : usd * rate),
    };
  }

  /** One call with an unknown price makes the total unknown, in each currency on its own */
  private addTotals(usd: number | null, rub: number | null): void {
    const { totals } = this;
    totals.costUsd = totals.costUsd === null || usd === null ? null : totals.costUsd + usd;
    totals.costRub = totals.costRub === null || rub === null ? null : totals.costRub + rub;
  }

  get used(): boolean {
    return this.state.calls > 0;
  }
}
