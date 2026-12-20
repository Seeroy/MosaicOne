import { type AccountRights, schemas } from "@mosaic/api-client";

export const MAX_CAP_RUB = 100_000;
export const MAX_CAP_TOKENS = 1_000_000_000;

export const canSaveRights = ({ shared, limits }: AccountRights): boolean =>
  shared.monthlyRub > 0 &&
  shared.monthlyRub <= MAX_CAP_RUB &&
  Number.isInteger(shared.monthlyTokens) &&
  shared.monthlyTokens > 0 &&
  shared.monthlyTokens <= MAX_CAP_TOKENS &&
  schemas.zAccountLimits.safeParse(limits).success;

export const sameRights = (a: AccountRights, b: AccountRights): boolean =>
  JSON.stringify(a) === JSON.stringify(b);
