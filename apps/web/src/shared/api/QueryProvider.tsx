"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createConnection } from "../freshness/connection.ts";
import { ConnectionProvider } from "../freshness/connection-context.ts";
import { reachHub } from "../freshness/reach-hub.ts";
import { leaveHub } from "./leave-hub.ts";
import { createQueryClient } from "./query-client.ts";
import { watchSessionEnd } from "./session-end.ts";

export function QueryProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("common");
  // the client lives longer than a language
  const words = useRef(t);
  words.current = t;
  const [queryClient] = useState(() => createQueryClient(() => words.current("saved")));
  const [connection] = useState(() => createConnection(queryClient, reachHub));
  useEffect(() => connection.start(window, navigator.onLine), [connection]);
  // the server decides where to send a browser without a session
  useEffect(() => watchSessionEnd(queryClient, () => leaveHub("reload")), [queryClient]);
  return (
    <QueryClientProvider client={queryClient}>
      <ConnectionProvider value={connection}>{children}</ConnectionProvider>
    </QueryClientProvider>
  );
}
