"use client";

import { useEffect, useRef, useState } from "react";

// part of the gap shown per frame, so big and small chunks take about the same time
const CATCH_UP = 1 / 15;
// twenty paints a second still read as typing, and each one lays the tail of the answer out anew
const PAINT_MS = 50;

// progress per run, so the stored answer continues where the live one stopped
const progress = new Map<string, number>();

/** For a retried attempt */
export const forgetSmoothText = (runId: string): void => void progress.delete(runId);

/** `start` begins from nothing, `where-left` continues a run and shows any other text at once */
export function useSmoothText(
  target: string,
  runId: string | null,
  from: "start" | "where-left",
): string {
  const startAt = (): number =>
    (runId === null ? undefined : progress.get(runId)) ?? (from === "start" ? 0 : target.length);
  const [shown, setShown] = useState(startAt);
  // outlives the effect, which starts over with every chunk
  const paintedAt = useRef(0);

  useEffect(() => {
    if (runId === null) return;
    let length = Math.min(
      progress.get(runId) ?? (from === "start" ? shown : target.length),
      target.length,
    );
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) length = target.length;
    let frame = 0;
    const tick = (): void => {
      const gap = target.length - length;
      if (gap > 0) length += Math.max(2, Math.ceil(gap * CATCH_UP));
      length = Math.min(length, target.length);
      const now = performance.now();
      if (length === target.length || now - paintedAt.current >= PAINT_MS) {
        paintedAt.current = now;
        setShown(length);
      }
      if (length < target.length) {
        progress.set(runId, length);
        frame = requestAnimationFrame(tick);
      } else if (from === "where-left") progress.delete(runId);
      else progress.set(runId, length);
    };
    tick();
    return () => cancelAnimationFrame(frame);
    // the shown length is read once at the start of each new target
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, runId, from]);

  return runId === null ? target : target.slice(0, shown);
}
