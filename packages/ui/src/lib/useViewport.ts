"use client";

import { useMemo, useSyncExternalStore } from "react";

function subscribe(changed: () => void): () => void {
  window.addEventListener("resize", changed);
  return () => window.removeEventListener("resize", changed);
}

// the Mini App writes the safe area of Telegram to these; a browser has none
const inset = (style: CSSStyleDeclaration, name: string): number =>
  Number.parseFloat(style.getPropertyValue(name)) || 0;

// a string, so that an unchanged window gives an equal snapshot
function read(): string {
  const style = document.documentElement.style;
  return [
    window.innerWidth,
    window.innerHeight,
    inset(style, "--tg-safe-top"),
    inset(style, "--tg-safe-bottom"),
  ].join(" ");
}

export interface Viewport {
  width: number;
  height: number;
  insets: { top: number; bottom: number };
}

export function useViewport(): Viewport {
  const snapshot = useSyncExternalStore(subscribe, read, () => "0 0 0 0");
  return useMemo(() => {
    const [width = 0, height = 0, top = 0, bottom = 0] = snapshot.split(" ").map(Number);
    return { width, height, insets: { top, bottom } };
  }, [snapshot]);
}
