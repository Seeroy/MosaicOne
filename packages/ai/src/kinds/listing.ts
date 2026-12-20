import { APIError } from "openai";
import { z } from "zod";
import type { ListPrices, ModelOption } from "../model-traits.ts";

// What the kinds with a model list of their own share

/** A price or a sum as these lists write it: a number or a string; anything else is unknown, never zero */
export const amount = z
  .union([z.number(), z.string().trim().min(1).pipe(z.coerce.number())])
  .pipe(z.number().nonnegative())
  .optional()
  .catch(undefined);

/** Roubles per million tokens; nothing without both sides of the price */
export function roublePrices(
  input: number | undefined,
  output: number | undefined,
  cached?: number,
): ListPrices | undefined {
  if (input === undefined || output === undefined) return undefined;
  return { inputPerM: input, cachedPerM: cached ?? null, outputPerM: output, currency: "RUB" };
}

/** A transcription priced by the length of the recording */
export const roublesPerSecond = (perSecond: number): ListPrices => ({
  inputPerM: null,
  cachedPerM: null,
  outputPerM: null,
  currency: "RUB",
  perSecond,
});

/** A model the list gives no capabilities for until told otherwise */
export const bareModel = (id: string): ModelOption => ({
  id,
  vision: false,
  search: false,
  pdf: false,
  audio: false,
  tools: null,
  stt: false,
});

export const byId = (a: ModelOption, b: ModelOption): number => a.id.localeCompare(b.id);

/** the default voice of the hub is a name of OpenAI, which others do not know */
export const OPENAI_DEFAULT_VOICE = "alloy";

/** The error of the SDK, so that a refused key or an empty balance reads like any provider's */
export async function refusal(response: Response): Promise<Error> {
  const message = (await response.text()).slice(0, 500);
  return APIError.generate(response.status, { message }, message, response.headers);
}

export const rub = (value: number): string => `${Math.round(value * 100) / 100} RUB`;
