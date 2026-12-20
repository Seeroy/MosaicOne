import { operationOf } from "../api/query-operation.ts";

/** `since` is when the oldest data arrived */
export type Freshness =
  | { kind: "live" }
  | { kind: "offline" | "refreshing"; since: number | null; missing: boolean };

export const LIVE: Freshness = { kind: "live" };

/** What is needed of a query that something on screen reads */
export interface ShownQuery {
  queryKey: readonly unknown[];
  state: {
    data: unknown;
    dataUpdatedAt: number;
    status: "pending" | "error" | "success";
    fetchStatus: "fetching" | "paused" | "idle";
  };
}

// read once by the frame and kept, so their age says nothing
const FRAME: ReadonlySet<string> = new Set([
  "getChatText",
  "getCurrentSession",
  "getOnboarding",
  "getPrivacy",
  "getProfile",
  "getSystemInfo",
  "listModuleRegistry",
]);

const isFrame = (key: readonly unknown[]): boolean => FRAME.has(operationOf(key) ?? "");

export function freshnessOf(
  shown: readonly ShownQuery[],
  { online, catchingUp }: { online: boolean; catchingUp: boolean },
): Freshness {
  if (online && !catchingUp) return LIVE;
  const dated = shown
    .filter(({ queryKey, state }) => state.data !== undefined && !isFrame(queryKey))
    .map(({ state }) => state.dataUpdatedAt);
  return {
    kind: online ? "refreshing" : "offline",
    since: dated.length === 0 ? null : Math.min(...dated),
    missing: shown.some(
      ({ state }) =>
        state.data === undefined && (state.status === "error" || state.fetchStatus === "paused"),
    ),
  };
}

export function sameFreshness(a: Freshness, b: Freshness): boolean {
  if (a.kind === "live" || b.kind === "live") return a.kind === b.kind;
  return a.kind === b.kind && a.since === b.since && a.missing === b.missing;
}
