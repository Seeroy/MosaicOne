import { QueryClient } from "@tanstack/react-query";
import { feedbackCache } from "./mutation-feedback.ts";

// data of a left screen is kept, to show it again without the hub
const KEPT_MS = 60 * 60_000;

/** `saved` words the toast of a mutation that says nothing of its own */
export function createQueryClient(saved: () => string): QueryClient {
  return new QueryClient({
    mutationCache: feedbackCache(saved),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // on the server a timer of an hour would hold the client of every rendered page
        ...(typeof window !== "undefined" && { gcTime: KEPT_MS }),
      },
      // a write is never queued for later: without the hub it fails and says so
      mutations: { networkMode: "always" },
    },
  });
}
