import { AppError, LimitErrors } from "@mosaic/core";
import type { MediaOutcome, Refusal } from "@mosaic/telegram";

const LIMITS: ReadonlySet<string> = new Set(Object.values(LimitErrors));

const refusalFrom = (error: AppError): Refusal => ({
  code: error.code,
  params: Object.fromEntries(
    Object.entries(error.params ?? {}).map(([key, value]) => [
      key,
      typeof value === "number" ? value : String(value),
    ]),
  ),
});

/** a limit the account ran into, as the bot words it; anything else is a fault of the update */
export const accountRefusal = (error: unknown): Refusal | null =>
  error instanceof AppError && LIMITS.has(error.code) ? refusalFrom(error) : null;

export const rejected = (error: AppError): MediaOutcome => ({
  kind: "rejected",
  ...refusalFrom(error),
});
