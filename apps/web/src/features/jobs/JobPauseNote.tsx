"use client";

import type { Job } from "@mosaic/api-client";
import { useJobText } from "./useJobText";

export function JobPauseNote({ job }: { job: Job }) {
  const note = useJobText().pauseNote(job);
  if (note === null) return null;
  // paused until a date is intended, not an error
  return (
    <p
      className={job.pausedUntil === null ? "text-danger text-sm" : "text-muted-foreground text-sm"}
    >
      {note}
    </p>
  );
}
