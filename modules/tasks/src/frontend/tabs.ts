import type { TaskView } from "./tasks-api.ts";

export type Tab = TaskView | "board" | "shared";

const PATHS = {
  today: "",
  open: "/all",
  board: "/board",
  done: "/done",
  shared: "/shared",
} as const satisfies Record<Tab, string>;

const TABS: readonly Tab[] = ["today", "open", "board", "done", "shared"];

/** The tab a screen of the manifest shows; `/board/:id` is the board with a task open over it */
export function tabOf(path: string): Tab {
  const own = path.replace(/\/(:id)?$/, "");
  return TABS.find((tab) => PATHS[tab] === own) ?? "today";
}

export const addressOf = (tab: Tab): string => `/m/tasks${PATHS[tab]}`;
