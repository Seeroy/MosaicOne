"use client";

import { listAsksQueryKey } from "@mosaic/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AskList } from "./AskList";

const AFTER_RECORD = ["follow_up", "missing"] as const;

export function ChatAsks({ running }: { running: boolean }) {
  const queryClient = useQueryClient();
  // a finished run may have written something worth asking about
  useEffect(() => {
    if (!running) void queryClient.invalidateQueries({ queryKey: listAsksQueryKey() });
  }, [running, queryClient]);
  return <AskList only={AFTER_RECORD} limit={1} className="max-h-[40dvh] overflow-y-auto" />;
}
