"use client";

import { useSyncExternalStore } from "react";
import { createListeners } from "../../shared/hooks/listeners.ts";

/** Intro until a step is chosen, null once closed in this tab */
export type TourView = { kind: "intro" } | { kind: "step"; id: string } | { kind: "closed" };

const INTRO: TourView = { kind: "intro" };

// kept outside React, Mini App frame changes remount screens
let view: TourView = INTRO;
const listeners = createListeners();

export function showTour(next: TourView): void {
  view = next;
  listeners.emit();
}

export const useTourView = (): TourView =>
  useSyncExternalStore(
    listeners.subscribe,
    () => view,
    () => INTRO,
  );
