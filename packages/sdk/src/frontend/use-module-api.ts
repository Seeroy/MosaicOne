import { useCallback, useMemo } from "react";
import { createModuleApi, type ModuleApi } from "./module-api.ts";
import { useSlug } from "./slug.ts";

/** the client of the module's own routes under `/api/m/<slug>/*` */
export function useModuleApi(): ModuleApi {
  const slug = useSlug("useModuleApi");
  return useMemo(() => createModuleApi(slug), [slug]);
}

/** react-query keys under the module's prefix, the core refetches them on the module's events */
export function useModuleQueryKey(): (...parts: unknown[]) => unknown[] {
  const slug = useSlug("useModuleQueryKey");
  return useCallback((...parts) => ["module", slug, ...parts], [slug]);
}
