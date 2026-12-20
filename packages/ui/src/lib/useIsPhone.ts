"use client";

import { useSyncExternalStore } from "react";

// the width below which Tailwind's `sm:` does not apply: the phone layout of the app
const PHONE = "(max-width: 639px)";

function subscribe(changed: () => void): () => void {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

export function useIsPhone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PHONE).matches,
    () => false,
  );
}
