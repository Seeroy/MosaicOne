"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { navigationEnded, pendingNavigation, subscribeNavigation } from "./progress.ts";

// a cancelled or redirected back navigation never changes the URL
const GIVE_UP_MS = 15_000;

export function TopProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const pending = useSyncExternalStore(subscribeNavigation, pendingNavigation, () => null);

  useEffect(() => navigationEnded(), [pathname, search]);
  useEffect(() => {
    if (pending === null) return undefined;
    const timer = setTimeout(navigationEnded, GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [pending]);

  if (pending === null) return null;
  return <div key={pending} aria-hidden="true" className="top-progress" />;
}
