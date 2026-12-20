import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { toProblem } from "../api/problem.ts";

const RETRY_MS = 3_000;

/** What the browser says about the network */
type NetworkEvents = Pick<EventTarget, "addEventListener" | "removeEventListener">;

export interface Connection {
  /** starts to watch; returns how to stop */
  start(browser: NetworkEvents, online: boolean): () => void;
  /** asks the hub now whether it is there */
  check(): Promise<void>;
  /** true from the moment the hub answers again until what is on screen has been asked for anew */
  isCatchingUp(): boolean;
  subscribe(listener: () => void): () => void;
}

/** While the hub is unreachable queries pause and keep the last data (ADR-0065) */
export function createConnection(
  client: QueryClient,
  reach: () => Promise<boolean>,
  retryMs: number = RETRY_MS,
): Connection {
  const listeners = new Set<() => void>();
  let catchingUp = false;
  let asking = false;
  let running = false;
  // a recovery overtaken by another loss must not mark the screen fresh
  let losses = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const setCatchingUp = (value: boolean): void => {
    if (catchingUp === value) return;
    catchingUp = value;
    for (const listener of listeners) listener();
  };

  const lose = (): void => {
    losses += 1;
    onlineManager.setOnline(false);
    setCatchingUp(false);
    clearTimeout(timer);
    if (running) timer = setTimeout(() => void check(), retryMs);
  };

  const recover = async (): Promise<void> => {
    const seen = losses;
    clearTimeout(timer);
    setCatchingUp(true);
    onlineManager.setOnline(true);
    // paused queries resume on the next tick, only then can they be awaited
    await new Promise((resolve) => setTimeout(resolve, 0));
    await client.invalidateQueries(undefined, { cancelRefetch: false });
    if (losses === seen) setCatchingUp(false);
  };

  const check = async (): Promise<void> => {
    if (asking) return;
    asking = true;
    const reached = await reach().catch(() => false);
    asking = false;
    if (!running) return;
    if (!reached) lose();
    else if (!onlineManager.isOnline()) await recover();
  };

  // a non problem+json answer may come from a proxy, so ping the hub
  const suspect = (error: unknown): void => {
    if (onlineManager.isOnline() && toProblem(error).code === "NETWORK") void check();
  };

  // browser online status is only a hint, the hub answer proves it
  const back = (): void => void check();

  return {
    start(browser, online) {
      running = true;
      onlineManager.setEventListener(() => {
        browser.addEventListener("online", back);
        browser.addEventListener("offline", lose);
        return () => {
          browser.removeEventListener("online", back);
          browser.removeEventListener("offline", lose);
        };
      });
      const offQueries = client.getQueryCache().subscribe((event) => {
        if (event.type !== "updated") return;
        if (event.action.type === "failed" || event.action.type === "error")
          suspect(event.action.error);
      });
      const offMutations = client.getMutationCache().subscribe((event) => {
        if (event.type !== "updated") return;
        if (event.action.type === "failed" || event.action.type === "error")
          suspect(event.action.error);
      });
      if (!online) lose();
      return () => {
        running = false;
        clearTimeout(timer);
        offQueries();
        offMutations();
        onlineManager.setEventListener(() => undefined);
        onlineManager.setOnline(true);
        setCatchingUp(false);
      };
    },
    check,
    isCatchingUp: () => catchingUp,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
