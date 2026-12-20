"use client";

import { notifyManager, onlineManager, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useConnection } from "./connection-context.ts";
import { type Freshness, freshnessOf, LIVE, sameFreshness } from "./freshness.ts";

export function useFreshness(): Freshness {
  const client = useQueryClient();
  const connection = useConnection();
  const [freshness, setFreshness] = useState<Freshness>(LIVE);

  useEffect(() => {
    const read = (): void => {
      const next = freshnessOf(client.getQueryCache().findAll({ type: "active" }), {
        online: onlineManager.isOnline(),
        catchingUp: connection.isCatchingUp(),
      });
      setFreshness((before) => (sameFreshness(before, next) ? before : next));
    };
    const offs = [
      // the cache notifies during render too, so batch updates after it
      client.getQueryCache().subscribe(notifyManager.batchCalls(read)),
      onlineManager.subscribe(read),
      connection.subscribe(read),
    ];
    read();
    return () => offs.forEach((off) => off());
  }, [client, connection]);

  return freshness;
}
