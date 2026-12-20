"use client";

import {
  type HomeOwnWidgetView,
  renderHomeWidgetOptions,
  renderHomeWidgetQueryKey,
} from "@mosaic/api-client";
import { UiNodeSchema } from "@mosaic/renderer";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useModuleChanges } from "./useModuleChanges";

/** Refetched on module changes and every minute, a core view listens to all modules */
export function usePinnedView(widget: HomeOwnWidgetView) {
  const queryClient = useQueryClient();
  const options = renderHomeWidgetOptions({ path: { id: widget.id } });
  const query = useQuery({ ...options, refetchInterval: 60_000 });
  useModuleChanges(
    widget.module === null ? null : [widget.module],
    () =>
      void queryClient.invalidateQueries({
        queryKey: renderHomeWidgetQueryKey({ path: { id: widget.id } }),
      }),
  );
  const parsed = query.data ? UiNodeSchema.safeParse(query.data.node) : null;
  return { node: parsed?.success ? parsed.data : null, error: query.error ?? parsed?.error };
}
