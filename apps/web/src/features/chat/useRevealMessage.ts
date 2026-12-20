"use client";

import { type RefObject, useEffect, useRef } from "react";

/** `stuck` is the follow-the-end flag, so call this before the effect that follows the end */
export function useRevealMessage(
  scroller: RefObject<HTMLElement | null>,
  stuck: RefObject<boolean>,
  target: string | null,
  present: boolean,
): void {
  const revealed = useRef(false);
  useEffect(() => {
    if (target === null) {
      if (revealed.current) stuck.current = true;
      revealed.current = false;
      return;
    }
    if (!present) return;
    stuck.current = false;
    revealed.current = true;
    scroller.current
      ?.querySelector(`[data-message="${target}"]`)
      ?.scrollIntoView({ block: "center" });
  }, [target, present, scroller, stuck]);
}
