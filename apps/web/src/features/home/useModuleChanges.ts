"use client";

import { listModuleRegistryOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { watchModule } from "@/shared/modules/module-changes";

/** null listens to all modules */
export function useModuleChanges(modules: readonly string[] | null, changed: () => void): void {
  const registry = useQuery(listModuleRegistryOptions());
  const slugs = (modules ?? (registry.data?.modules ?? []).map((module) => module.slug)).join(" ");
  const notify = useEffectEvent(changed);
  useEffect(() => {
    const stops = slugs
      .split(" ")
      .filter((slug) => slug !== "")
      .map((slug) => watchModule(slug, () => notify()));
    return () => {
      for (const stop of stops) stop();
    };
  }, [slugs]);
}
