"use client";

import type { HomePageStatus } from "@mosaic/api-client";
import { useState } from "react";
import { reviewOf } from "./review";

/** `fresh`: fetched after the widget appeared */
export function useReviewedPage(latest: HomePageStatus | undefined, fresh: boolean) {
  const [held, setHeld] = useState<HomePageStatus | null>(null);
  const review = latest ? reviewOf(held, latest) : null;
  if (review && fresh && review.held !== held) setHeld(review.held);
  return {
    status: review?.shown,
    outdated: review?.outdated === true,
    showLatest: () => setHeld(latest ?? null),
  };
}
