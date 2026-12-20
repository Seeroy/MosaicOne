"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { type GoTarget, goTargetOf } from "./go-keys.ts";
import { isTyping } from "../../shared/keys/is-typing.ts";

const SEQUENCE_MS = 1_200;

export function useGoKeys(): void {
  const router = useRouter();
  useEffect(() => {
    let armedAt = 0;
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      if (document.querySelector('[role="dialog"]')) return;
      const armed = event.timeStamp - armedAt < SEQUENCE_MS;
      armedAt = 0;
      const target: GoTarget | null = armed ? goTargetOf(event.code) : null;
      if (target) {
        // screens below have single key shortcuts, so mark the event handled
        event.preventDefault();
        router.push(target);
      } else if (event.code === "KeyG") {
        armedAt = event.timeStamp;
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [router]);
}
