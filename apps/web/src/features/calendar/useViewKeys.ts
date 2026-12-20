"use client";

import { useEffect } from "react";
import type { View } from "./calendar-dates.ts";
import { isTyping } from "../../shared/keys/is-typing.ts";

const VIEW_KEYS: Partial<Record<string, View>> = {
  KeyD: "day",
  KeyX: "threeDays",
  KeyW: "week",
  KeyM: "month",
  KeyA: "schedule",
  KeyY: "year",
};

/** Matched by physical key, so hotkeys work with a Russian layout too */
export function useViewKeys({
  blocked,
  onView,
  onToday,
  onStep,
  onCreate,
}: {
  /** something is open over the grid */
  blocked: boolean;
  onView: (view: View) => void;
  onToday: () => void;
  onStep: (direction: 1 | -1) => void;
  onCreate: () => void;
}): void {
  useEffect(() => {
    const onKey = (key: KeyboardEvent): void => {
      if (key.metaKey || key.ctrlKey || key.altKey || key.defaultPrevented) return;
      if (isTyping(key.target) || blocked) return;
      const picked = VIEW_KEYS[key.code];
      if (picked) onView(picked);
      else if (key.code === "KeyT") onToday();
      else if (key.code === "KeyJ" || key.code === "ArrowRight") onStep(1);
      else if (key.code === "KeyK" || key.code === "ArrowLeft") onStep(-1);
      else if (key.code === "KeyC") onCreate();
      else return;
      key.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
}
