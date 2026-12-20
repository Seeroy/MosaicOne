import type { ModulePackageReview } from "@mosaic/api-client";
import type { Choice } from "./model.ts";

export const widens = (review: ModulePackageReview): boolean =>
  review.installedVersion !== null && review.permissions.some((permission) => permission.added);

/** only a package that would otherwise run isolated can be promoted */
export const promotes = (review: ModulePackageReview, choice: Choice): boolean =>
  choice.trusted && review.trust === "isolated";

/** A package with a yes still missing is not sent at all */
export function lacksConsent(review: ModulePackageReview, choice: Choice): boolean {
  if (review.signatureConcern !== null && !choice.confirmUnsigned) return true;
  if (widens(review) && !choice.confirmPermissions) return true;
  return promotes(review, choice) && review.signature !== "signed" && !choice.confirmTrustUnsigned;
}

/** a flag goes out only for a warning that was on screen and was agreed to */
export const confirmationsOf = (
  review: ModulePackageReview,
  choice: Choice,
): { confirmUnsigned: boolean; confirmPermissions: boolean } => ({
  confirmUnsigned: review.signatureConcern !== null && choice.confirmUnsigned,
  confirmPermissions: widens(review) && choice.confirmPermissions,
});

/** What "agree to all" sets: a yes for every warning on screen, never a higher trust level */
export const agreement = (choice: Choice, on: boolean): Partial<Choice> => ({
  confirmUnsigned: on,
  confirmPermissions: on,
  confirmTrustUnsigned: on && choice.trusted,
  grantAll: on,
});

export const agreedToAll = (review: ModulePackageReview, choice: Choice): boolean =>
  choice.grantAll && !lacksConsent(review, choice);
