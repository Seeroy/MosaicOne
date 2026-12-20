"use client";

import type { Box } from "@mosaic/ui/lib/place-card";
import { useEffect, useState } from "react";

const LOOK_EVERY_MS = 200;

// sidebar and tab bar share names, only one is visible
function findTarget(names: readonly string[]): Element | undefined {
  for (const name of names) {
    const found = [...document.querySelectorAll(`[data-tour~="${CSS.escape(name)}"]`)].find(
      (element) => {
        const { width, height } = element.getBoundingClientRect();
        return width > 0 && height > 0 && getComputedStyle(element).visibility !== "hidden";
      },
    );
    if (found) return found;
  }
  return undefined;
}

const same = (a: Box | null, b: Box | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.top === b.top &&
    a.left === b.left &&
    a.width === b.width &&
    a.height === b.height);

/** Keeps looking, screens load late and layouts change */
export function useTourTarget(names: readonly string[]): Box | null {
  const [box, setBox] = useState<Box | null>(null);
  const key = names.join(" ");
  useEffect(() => {
    let shown: Element | undefined;
    const look = (): void => {
      const element = findTarget(key.split(" ").filter(Boolean));
      if (element && element !== shown)
        element.scrollIntoView({ block: "nearest", inline: "nearest" });
      shown = element;
      const rect = element?.getBoundingClientRect();
      const next = rect
        ? { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
        : null;
      setBox((current) => (same(current, next) ? current : next));
    };
    look();
    const timer = setInterval(look, LOOK_EVERY_MS);
    return () => clearInterval(timer);
  }, [key]);
  return box;
}
