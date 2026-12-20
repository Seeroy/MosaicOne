import type { JobRun } from "@mosaic/api-client";

export const STATUS_BADGE: Record<
  JobRun["status"],
  "default" | "secondary" | "destructive" | "outline"
> = {
  queued: "outline",
  running: "default",
  completed: "secondary",
  failed: "destructive",
  stopped: "outline",
  skipped: "outline",
};

/** Screens poll while a run is in flight */
export const isInFlight = (status: JobRun["status"] | undefined): boolean =>
  status === "queued" || status === "running";
