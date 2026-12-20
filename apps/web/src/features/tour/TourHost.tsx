"use client";

import { getTourOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useFirstRun } from "@/features/onboarding/useFirstRun.ts";
import { TourRun } from "./TourRun";
import { useTourView } from "./tour-view.ts";

/** Opens after the first-run wizard until walked or skipped */
export function TourHost() {
  const view = useTourView();
  const firstRunDone = useFirstRun();
  const tour = useQuery(getTourOptions());
  if (view.kind === "closed" || !firstRunDone || !tour.data || tour.data.done) return null;
  return <TourRun view={view} seen={tour.data.seen} />;
}
