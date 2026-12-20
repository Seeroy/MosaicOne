import { isSource } from "./audit-sources.ts";

export const ALL = "all";
const PERIODS = { all: null, day: 1, week: 7, month: 30 } as const;
export type Period = keyof typeof PERIODS;
export const PERIOD_KEYS = ["all", "day", "week", "month"] as const satisfies readonly Period[];
export type ResultFilter = "all" | "success" | "failed";
export type PerformerFilter = "all" | "agent" | "owner" | "system";

export interface AuditFilters {
  search: string;
  performer: PerformerFilter;
  category: string;
  source: string;
  result: ResultFilter;
  period: Period;
}

export const NO_FILTERS: AuditFilters = {
  search: "",
  performer: "all",
  category: ALL,
  source: ALL,
  result: "all",
  period: "all",
};

export function toAuditQuery({
  search,
  performer,
  category,
  source,
  result,
  period,
}: AuditFilters) {
  const days = PERIODS[period];
  return {
    ...(search.trim() !== "" && { q: search.trim() }),
    ...(performer !== "all" && { performer }),
    ...(category !== ALL && { category }),
    ...(source !== ALL && isSource(source) && { source }),
    ...(result !== "all" && { result }),
    ...(days !== null && { from: new Date(Date.now() - days * 86_400_000) }),
  };
}

/** Search and performer are always on screen, so they do not count */
export const narrowedCount = ({ category, source, result, period }: AuditFilters): number =>
  [category !== ALL, source !== ALL, result !== "all", period !== "all"].filter(Boolean).length;
