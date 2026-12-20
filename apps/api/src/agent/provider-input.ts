import { type ProviderAdapter } from "@mosaic/ai";
import { AppError, CommonErrors, RequestContext } from "@mosaic/core";

export const invalid = (path: string, message: string): AppError =>
  new AppError(CommonErrors.VALIDATION_FAILED, { errors: [{ path, message }] });

/** Only the strings the kind declares are kept, and each has to look like one */
export function checkedParams(
  adapter: Pick<ProviderAdapter, "params">,
  given: Record<string, string>,
): Record<string, string> {
  return Object.fromEntries(
    (adapter.params ?? []).map(({ key, pattern }) => {
      const value = given[key]?.trim() ?? "";
      if (!pattern.test(value)) throw invalid(`params.${key}`, "missing or not in the right form");
      return [key, value];
    }),
  );
}

/** The permission of a private address exists only for the kinds that offer it */
export function permission(
  adapter: Pick<ProviderAdapter, "privateAddress"> | null,
  asked: boolean,
): boolean {
  if (!asked) return false;
  // the network behind the hub is the installation's, not a thing any account may point it into
  if (RequestContext.current()?.administrator !== true) {
    throw new AppError(CommonErrors.ADMIN_REQUIRED);
  }
  if (adapter?.privateAddress !== true) {
    throw invalid("allowPrivateAddress", "this provider has no such setting");
  }
  return true;
}
