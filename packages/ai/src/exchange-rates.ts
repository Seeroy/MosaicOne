import { z } from "zod";

/** The daily rates of the Bank of Russia: public, no key, one small JSON */
export const DEFAULT_RATES_URL = "https://www.cbr-xml-daily.ru/daily_json.js";

const RatesSchema = z.object({
  Valute: z.object({
    USD: z.object({ Value: z.number().positive(), Nominal: z.number().positive() }),
  }),
});

// a rate far outside this range is a broken feed, not the market: refuse it instead of billing nonsense
const MIN_RUB_PER_USD = 10;
const MAX_RUB_PER_USD = 1000;

export class RatesFetchError extends Error {}

export interface FetchRatesOptions {
  url?: string | undefined;
  fetch?: ((input: string, init?: RequestInit) => Promise<Response>) | undefined;
  timeoutMs?: number | undefined;
}

/** Roubles per one US dollar, from the central bank feed */
export async function fetchRubPerUsd(options: FetchRatesOptions = {}): Promise<number> {
  const get = options.fetch ?? fetch;
  let response: Response;
  try {
    response = await get(options.url ?? DEFAULT_RATES_URL, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
    });
  } catch (error: unknown) {
    throw new RatesFetchError("The exchange rate feed did not answer", { cause: error });
  }
  if (!response.ok)
    throw new RatesFetchError(`The exchange rate feed answered HTTP ${response.status}`);
  // the feed is served as application/javascript, so the body is read as text and parsed here
  let body: unknown;
  try {
    body = JSON.parse(await response.text());
  } catch (error: unknown) {
    throw new RatesFetchError("The exchange rate feed is not JSON", { cause: error });
  }
  const parsed = RatesSchema.safeParse(body);
  if (!parsed.success) throw new RatesFetchError("The exchange rate feed has no USD rate");
  const { Value, Nominal } = parsed.data.Valute.USD;
  const rate = Value / Nominal;
  if (rate < MIN_RUB_PER_USD || rate > MAX_RUB_PER_USD)
    throw new RatesFetchError(`The rate ${rate} is out of range`);
  return rate;
}

/** A stored rate older than this is not used: wrong roubles are worse than unknown ones */
export const MAX_RATE_AGE_MS = 14 * 24 * 60 * 60 * 1000;
