"use client";

import { useEffect, useState } from "react";
import { keyboardOpen, takesText } from "./keyboard.ts";

export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport || !window.matchMedia("(pointer: coarse)").matches) return;
    let width = 0;
    let tallest = 0;
    const look = (): void => {
      // a turned phone has another full height
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        tallest = 0;
      }
      const height = viewport.height * viewport.scale;
      tallest = Math.max(tallest, height);
      const focused = document.activeElement;
      setOpen(keyboardOpen(focused !== null && takesText(focused), height, tallest));
    };
    look();
    // not on focusout: the bar would come back and move a button from under the finger that is tapping it
    viewport.addEventListener("resize", look);
    document.addEventListener("focusin", look);
    return () => {
      viewport.removeEventListener("resize", look);
      document.removeEventListener("focusin", look);
    };
  }, []);
  return open;
}
