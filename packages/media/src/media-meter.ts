/** What a model call of media costs: usage in tokens, a ready cost, a length or nothing */
import { type Prices, reportedCost, type RoleClient, type UsageMeter } from "@mosaic/ai";
import { z } from "zod";

const TokenUsageSchema = z.looseObject({ input_tokens: z.number(), output_tokens: z.number() });
const DurationSchema = z
  .looseObject({
    seconds: z.number().optional().catch(undefined),
    durationSeconds: z.number().optional().catch(undefined),
    duration: z.number().optional().catch(undefined),
  })
  .catch({});
const NO_PRICES = { inputPerM: null, cachedPerM: null, outputPerM: null };
export const NO_TOKENS = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };

/** The price of a recording by its length, as a cost the meter reads; null when nobody names a price or a length */
function byLength(prices: Prices, usage: unknown, measured: number | null): object | null {
  const said = DurationSchema.parse(usage);
  const seconds = said.seconds ?? said.durationSeconds ?? said.duration ?? measured;
  if (!prices.perSecond || seconds === null) return null;
  const cost = seconds * prices.perSecond;
  return prices.currency === "RUB" ? { cost_rub: cost } : { cost_usd: cost };
}

/** these endpoints report tokens, a ready cost, only a length or nothing */
export async function meterMedia(
  role: RoleClient,
  meter: UsageMeter,
  usage: unknown,
  measured: number | null = null,
): Promise<void> {
  const reported = z.looseObject({}).catch({}).parse(usage);
  const counted = TokenUsageSchema.safeParse(usage);
  const tokens = counted.success
    ? {
        ...counted.data,
        prompt_tokens: counted.data.input_tokens,
        completion_tokens: counted.data.output_tokens,
        total_tokens: counted.data.input_tokens + counted.data.output_tokens,
      }
    : null;
  const charged =
    reportedCost(reported, role.costCurrency) !== null ||
    ((await role.billing?.read(reported)) ?? null) !== null;
  const prices = role.pricesAt(new Date());
  if (tokens && (charged || prices.inputPerM !== null)) return meter.add(role, tokens);
  // without tokens to price, the prices of the role would make the call free
  const unpriced = { ...role, pricesAt: () => NO_PRICES };
  if (charged) return meter.add(unpriced, { ...reported, ...NO_TOKENS });
  const timed = byLength(prices, usage, measured);
  if (timed) return meter.add(unpriced, { ...(tokens ?? NO_TOKENS), ...timed });
  return tokens ? meter.add(role, tokens) : meter.recordUnknown(role);
}

/** The cost in roubles a kind names in a header of the answer, null when there is none */
export function headerCost(role: RoleClient, response: Response): number | null {
  const header = role.adapter.costHeader && response.headers.get(role.adapter.costHeader);
  const cost = header ? Number(header) : Number.NaN;
  return Number.isFinite(cost) && cost >= 0 ? cost : null;
}

/** The `usage` of an answer, with the cost of the header where the usage names none itself */
export function billedUsage(role: RoleClient, response: Response, usage: unknown): unknown {
  const cost = headerCost(role, response);
  const reported = z.looseObject({}).catch({}).parse(usage);
  if (cost === null || reportedCost(reported, role.costCurrency) !== null) return usage;
  return { ...reported, cost_rub: cost };
}
