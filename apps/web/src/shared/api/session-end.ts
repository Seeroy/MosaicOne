import type { QueryClient } from "@tanstack/react-query";
import { toProblem } from "./problem.ts";

/** Fires when cached data is refused for lack of a session, ended elsewhere */
export function watchSessionEnd(client: QueryClient, ended: () => void): () => void {
  return client.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "error") return;
    if (event.query.state.data === undefined) return;
    if (toProblem(event.action.error).code === "UNAUTHENTICATED") ended();
  });
}
