/** The consent card must not change under the owner's pointer */

import type { HomePageStatus } from "@mosaic/api-client";

export interface Review {
  /** what is kept on screen while the owner decides; null when nothing waits for them */
  held: HomePageStatus | null;
  shown: HomePageStatus;
  /** the page or its list of data is newer than what is shown */
  outdated: boolean;
}

const sameConsent = (left: HomePageStatus, right: HomePageStatus): boolean =>
  left.digest === right.digest && left.page?.versionId === right.page?.versionId;

export function reviewOf(held: HomePageStatus | null, latest: HomePageStatus): Review {
  if (latest.access !== "needed" || !latest.page)
    return { held: null, shown: latest, outdated: false };
  if (!held || sameConsent(held, latest)) return { held: latest, shown: latest, outdated: false };
  return { held, shown: held, outdated: true };
}
