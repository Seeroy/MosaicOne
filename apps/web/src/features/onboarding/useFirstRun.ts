"use client";

import { getOnboardingOptions, getWelcomeOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";

/** Whether the first run of this account is behind: the installation's for the administrator, their own for others */
export function useFirstRun(): boolean | undefined {
  // each answers "done" to whoever it is not meant for
  const onboarding = useQuery(getOnboardingOptions());
  const welcome = useQuery(getWelcomeOptions());
  if (onboarding.data?.done === false || welcome.data?.done === false) return false;
  return onboarding.data && welcome.data ? true : undefined;
}
