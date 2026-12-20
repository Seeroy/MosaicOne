"use client";

import {
  type HomeBuiltWidget,
  readHomeWidgetOptions,
  readHomeWidgetQueryKey,
} from "@mosaic/api-client";
import { UiNodeSchema } from "@mosaic/renderer";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { delayAfterChange, modulesOf } from "./assembled-model";
import { useModuleChanges } from "./useModuleChanges";

export function useAssembledWidget(widget: HomeBuiltWidget) {
  const queryClient = useQueryClient();
  const path = { id: widget.id };
  const query = useQuery({
    ...readHomeWidgetOptions({ path }),
    refetchInterval: widget.everyMinutes * 60_000,
    refetchOnMount: "always",
  });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useModuleChanges(modulesOf(widget), () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => void queryClient.invalidateQueries({ queryKey: readHomeWidgetQueryKey({ path }) }),
      delayAfterChange(query.data, Date.now()),
    );
  });
  const parsed = query.data?.node ? UiNodeSchema.safeParse(query.data.node) : null;
  return {
    node: parsed?.success ? parsed.data : null,
    problem: query.data?.problem ?? null,
    error: query.error ?? (parsed?.success === false ? parsed.error : null),
  };
}
